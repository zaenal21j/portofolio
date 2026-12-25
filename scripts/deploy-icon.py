"""Publish the static export using an FTP account rooted at public_html."""
import ftplib
import os
import ssl
from pathlib import Path


def main():
    user = os.environ.get("ICON_FTPS_USER")
    password = os.environ.get("ICON_FTPS_PASSWORD")
    if not user or not password:
        raise SystemExit("Configure ICON_FTPS_USER and ICON_FTPS_PASSWORD in GitHub Actions secrets.")

    output = Path("out")
    if not (output / "index.html").is_file():
        raise SystemExit("Build the static Next.js export first.")
    files = sorted(
        (path.relative_to(output) for path in output.rglob("*") if path.is_file()),
        key=lambda path: (path.name == "index.html", path == Path("index.html"), path.as_posix()),
    )

    with ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=25) as ftp:
        ftp.connect("genuine.jagoanhosting.id", 21)
        ftp.login(user, password)
        ftp.prot_p()
        ftp.voidcmd("TYPE I")
        ftp.size("index.html")
        for path in files:
            for parent in reversed(list(path.parents)[:-1]):
                try:
                    ftp.mkd(parent.as_posix())
                except ftplib.error_perm as error:
                    if not str(error).startswith("550"):
                        raise
            pending = path.with_name(path.name + ".upload")
            with (output / path).open("rb") as source:
                ftp.storbinary("STOR " + pending.as_posix(), source)
            ftp.rename(pending.as_posix(), path.as_posix())
    print(f"Published {len(files)} files to ICON.")


if __name__ == "__main__":
    main()
