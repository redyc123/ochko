"""Run the FastAPI route endpoint against the local OSRM instance."""
from main import app, app_state
from navigation.router import OsrmRouter


# The application's existing test hook skips GigaChat initialization.
app_state.gigachat = object()
app_state.router = OsrmRouter(
    base_url="http://127.0.0.1:5000",
    min_interval_ms=0,
    use_routed_prefix=False,
)
