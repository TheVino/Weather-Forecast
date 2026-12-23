import json
import os
import sys

import webview

# Same page as the Tauri widget (dist/index.html), same window size, and a fixed city so both apps
# fetch and render the same forecast. Set this city in the Tauri app too before measuring.
CITY = {"name": "São Paulo", "region": "São Paulo", "country": "Brasil", "lat": -23.5475, "lon": -46.63611}

# Frozen (PyInstaller onefile) resolves bundled dist/ via _MEIPASS; otherwise use the repo's dist/.
root = sys._MEIPASS if getattr(sys, "frozen", False) else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
page = os.path.join(root, "dist", "index.html")

# pywebview starts with empty storage: save the city once, then reload so the widget starts with it.
SEED = "if (!localStorage.getItem('wf.city')) { localStorage.setItem('wf.city', %s); location.reload(); }" % json.dumps(
    json.dumps(CITY)
)


def on_loaded(window):
    window.evaluate_js(SEED)


window = webview.create_window("Weather (python)", page, width=360, height=330, frameless=True)
window.events.loaded += on_loaded
webview.start()
