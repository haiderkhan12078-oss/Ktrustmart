"""Build React before Vercel collects Django static files. Never change a database here."""
import os
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / "frontend"


def main():
    npm = "npm.cmd" if os.name == "nt" else "npm"
    subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=FRONTEND, check=True)
    subprocess.run([npm, "run", "build"], cwd=FRONTEND, check=True)
    # The function must have the HTML template even when static files go to the CDN.
    shutil.copyfile(FRONTEND / "dist/index.html", ROOT / "store/templates/storefront.html")


if __name__ == "__main__":
    main()
