"""Model selection, credential isolation and the shared settings contract."""

import httpx
import pytest
from fastapi.testclient import TestClient

from ltg_deckbuilder import flavour
from ltg_game_server import llm
from ltg_game_server.app import app


@pytest.fixture(autouse=True)
def settings(monkeypatch, tmp_path):
    monkeypatch.setattr(llm, "SETTINGS_PATH", tmp_path / "llm_settings.json")
    monkeypatch.delenv("LTG_PLAYTEST", raising=False)
    monkeypatch.delenv("LTG_LLM_TAPE", raising=False)


def test_settings_endpoint_keeps_provider_keys_private_and_independent():
    client = TestClient(app)
    path = "/api/llm/settings"
    assert not client.get(path).json()["has_google_key"]
    client.put(path, json={"api_key": "router-secret"})
    saved = client.put(path, json={"google_api_key": " google-secret "})
    for response in (saved, client.get(path)):
        assert response.status_code == 200
        assert response.json()["has_key"] and response.json()["has_google_key"]
        assert "router-secret" not in response.text and "google-secret" not in response.text
        assert "api_key" not in response.json() and "google_api_key" not in response.json()
    client.put(path, json={"model": "gemini-helium", "google_api_key": ""})
    assert llm.load_settings()["google_api_key"] == "google-secret"
    cleared = client.put(path, json={"google_api_key": None}).json()
    assert not cleared["has_google_key"] and cleared["has_key"]
    assert llm.load_settings()["api_key"] == "router-secret"


@pytest.fixture
def requests_sent(monkeypatch):
    calls = []

    def post(url, *, json, headers, timeout):
        calls.append((url, headers, json))
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"a":"light"}'},
                                                      "finish_reason": "stop"}]})

    monkeypatch.setattr(httpx, "post", post)
    return calls


@pytest.mark.parametrize("model,google", [
    ("anthropic/claude-opus-5.6", False),
    ("anthropic/claude-sonnet-5.6", False),
    ("openai/gpt-6.3-astra", False),
    ("google/gemini-3.8-flash", False),
    ("gemini-helium", True),
    ("gemini-4-carbon", True),
    ("gemini-4-neon", True),
])
def test_task_overrides_route_game_and_flavour_to_the_right_provider(model, google, requests_sent, tmp_path):
    public = llm.save_settings({
        "api_key": "router-secret", "google_api_key": "google-secret",
        "model": "openai/gpt-6-sol" if google else "gemini-helium",
        "task_models": {"towns": model, "flavour": model},
    })
    labels = {m["id"]: m["label"] for m in public["models"]}
    assert ("(Google)" if google else "(OpenRouter)") in labels[model]
    assert llm._scenario_chat("sys", "go", 1, dict, "town", task="towns") == {"a": "light"}
    assert flavour.generate_flavours({"cards": [{"id": "a"}]}, tmp_path) == {"a": "light"}
    assert len(requests_sent) == 2
    for url, headers, payload in requests_sent:
        assert payload["model"] == model
        assert payload["response_format"] == {"type": "json_object"}
        if google:
            assert url == "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
            assert headers["Authorization"] == "Bearer google-secret"
            assert "X-Title" not in headers and "HTTP-Referer" not in headers
            assert isinstance(payload["messages"][0]["content"], str)
        else:
            assert url == llm.OPENROUTER_URL
            assert headers["Authorization"] == "Bearer router-secret"
        if model == "openai/gpt-6.3-astra":
            assert "temperature" not in payload
    assert requests_sent[0][2]["max_tokens"] == llm.SCENARIO_MAX_TOKENS
    assert requests_sent[1][2]["max_tokens"] == flavour.MAX_TOKENS


def test_google_only_playtest_and_missing_keys(requests_sent, tmp_path):
    llm.save_settings({"google_api_key": "g", "playtest": True, "playtest_model": "gemini-4-neon"})
    assert llm._scenario_chat("sys", "go", 1, dict, "act") == {"a": "light"}
    assert flavour.load_llm_settings(tmp_path) == {"model": "gemini-4-neon", "api_key": "g"}
    llm.save_settings({"playtest": False})
    with pytest.raises(ValueError, match="No OpenRouter API key"):
        llm.generate_encounter([])
    llm.save_settings({"model": "gemini-helium", "api_key": "r", "google_api_key": None})
    with pytest.raises(ValueError, match="No Google API key"):
        llm.generate_adventure([])
    with pytest.raises(ValueError, match="No Google API key"):
        flavour.generate_flavours({"cards": [{"id": "a"}]}, tmp_path)
    assert len(requests_sent) == 1
