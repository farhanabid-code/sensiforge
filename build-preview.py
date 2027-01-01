from pathlib import Path
root = Path(__file__).resolve().parent
html = (root / "index.html").read_text()
html = html.replace('<link rel="stylesheet" href="styles.css">',
                    "<style>\n" + (root / "styles.css").read_text() + "\n</style>")
html = html.replace('<script src="core.js"></script>',
                    "<script>\n" + (root / "core.js").read_text() + "\n</script>")
html = html.replace('<script src="app.js"></script>',
                    "<script>\n" + (root / "app.js").read_text() + "\n</script>")
out = root.parent / "your_files" / "sensiforge" / "sensiforge-preview.html"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html)
print(out, len(html))
