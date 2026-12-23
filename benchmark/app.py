import os
import sys

import webview

# Frozen (PyInstaller onefile) resolves bundled dist/ via _MEIPASS; otherwise use the repo's dist/.
root = sys._MEIPASS if getattr(sys, "frozen", False) else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
page = os.path.join(root, "dist", "demo.html")

webview.create_window("Weather (python)", page, width=360, height=300, frameless=True)
webview.start()
