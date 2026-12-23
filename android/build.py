"""Build Shiji's Android shell with the Android SDK command-line tools."""
import argparse, os, shutil, subprocess, tempfile, zipfile
from pathlib import Path

SRC = Path(__file__).resolve().parent
WEB = SRC.parent
FILES = (
    "index.html", "ledger.js", "app.js", "sync.js", "ui.css", "icon-192.png",
    "icon-512.png", "icon.svg", "app.webmanifest", "sw.js", "vendor/qr.js",
    "vendor/mqtt.min.js", "vendor/qr-LICENSE.md", "vendor/mqtt-LICENSE.md", "LICENSE"
)
def run(*args):
    subprocess.run(list(map(str,args)),check=True)

def main():
    parser=argparse.ArgumentParser(description="Compile and sign a local APK")
    parser.add_argument("--sdk",type=Path,default=os.getenv("ANDROID_HOME") or os.getenv("ANDROID_SDK_ROOT"))
    parser.add_argument("--build-tools",default="35.0.0")
    parser.add_argument("--zxing",type=Path,required=True,help="ZXing Core 3.5.3 JAR")
    parser.add_argument("--ks",type=Path,required=True,help="Your own local signing keystore")
    parser.add_argument("--out",type=Path,required=True,help="Output APK outside the published site")
    a=parser.parse_args()
    if not a.sdk:parser.error("Supply --sdk or set ANDROID_HOME.")
    if not a.ks.is_file() or not a.zxing.is_file():parser.error("Keystore and ZXing jar must already exist.")
    if a.out.resolve().is_relative_to(WEB) or a.ks.resolve().is_relative_to(WEB):
        parser.error("Keep signing keys and APKs outside the web source tree.")
    import hashlib
    if hashlib.sha256(a.zxing.read_bytes()).hexdigest()!="8d8064c1636fdaef7189dd9055c7d59950a8940a12f2293956446ec3c109fd82":
        parser.error("Unexpected ZXing Core 3.5.3 JAR.")
    tools=a.sdk/"build-tools"/a.build_tools
    jar=a.sdk/"platforms/android-35/android.jar"
    native=".exe" if os.name=="nt" else ""
    launcher=".bat" if os.name=="nt" else ""
    aapt=tools/("aapt2"+native)
    sign=tools/("apksigner"+launcher)
    with tempfile.TemporaryDirectory(prefix="shiji-") as d:
        b=Path(d)
        st=b/"assets/site"
        st.mkdir(parents=True)
        for n in FILES:
            f=WEB/n
            if not f.resolve().is_relative_to(WEB) or not f.is_file():raise RuntimeError(n)
            (st/n).parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(f,st/n)
        for n in ("zxing-LICENSE.txt","zxing-NOTICE.txt"):shutil.copyfile(SRC/n,st/n)
        (b/"res/drawable-nodpi").mkdir(parents=True)
        (b/"res/values").mkdir()
        shutil.copyfile(WEB/"icon-512.png",b/"res/drawable-nodpi/shiji.png")
        shutil.copyfile(SRC/"styles.xml",b/"res/values/styles.xml")
        run(aapt,"compile","--dir",b/"res","-o",b/"res.zip")
        run(aapt,"link","-I",jar,"--manifest",SRC/"AndroidManifest.xml","-A",b/"assets",
            "-o",b/"base.apk","--min-sdk-version","26","--target-sdk-version","35",b/"res.zip")
        (b/"classes").mkdir()
        run("javac","-source","8","-target","8","-g:none","-encoding","UTF-8","-classpath",
            os.pathsep.join(map(str,[jar,a.zxing])),"-d",b/"classes",*sorted(SRC.glob("*.java")))
        with zipfile.ZipFile(b/"app.jar","w") as dest:
            for f in sorted((b/"classes").rglob("*.class")):
                dest.write(f,f.relative_to(b/"classes").as_posix())
        (b/"dex").mkdir()
        run(tools/("d8"+launcher),"--min-api","26","--release","--lib",jar,
            "--output",b/"dex",b/"app.jar",a.zxing)
        with zipfile.ZipFile(b/"base.apk") as src,zipfile.ZipFile(b/"unsigned.apk","w") as dest:
            for n in src.namelist():
                method=zipfile.ZIP_STORED if n.endswith(".arsc") else zipfile.ZIP_DEFLATED
                dest.writestr(n,src.read(n),compress_type=method)
            dest.write(b/"dex/classes.dex","classes.dex",compress_type=zipfile.ZIP_DEFLATED)
        run(tools/("zipalign"+native),"4",b/"unsigned.apk",b/"aligned.apk")
        run(sign,"sign","--ks",a.ks,"--out",b/"signed.apk",b/"aligned.apk")
        run(sign,"verify","--verbose","--min-sdk-version","26",b/"signed.apk")
        a.out.parent.mkdir(parents=True,exist_ok=True)
        if a.out.exists():parser.error("Choose a new output filename.")
        shutil.copyfile(b/"signed.apk",a.out)
if __name__=="__main__":main()
