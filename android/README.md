# 时迹 Android 版

Android 8 及以上。请保持系统 WebView 或 Chrome 处于可用状态。页面资源随 APK 安装，打开时不需要加载网站。记录只保存在本应用的本机存储。卸载或清除应用数据会删除本机记录，操作前请导出备份。

## 配对与备份

- 配对需要用户主动开启。可以粘贴配对码，或在“扫码”里选择系统相机、相册。图片由设备上的 ZXing Core 识别，不上传。时迹只为相机提供临时文件，不直接申请相机或读取整部手机相册的权限。
- 配对后使用网页端同样的加密同步机制和中继，双方应同时打开应用并联网。请保管好配对码。中继不充当备份。
- 导入和导出由系统文件选择器完成。填写文件名后，还需在系统保存窗口确认。

## 从源码构建

本目录放在网页源码根目录下的 android 子目录内。准备 JDK 17、Python 3.10+、Android SDK Platform 35、Build Tools 35.0.0。设置 ANDROID_HOME 或提供 --sdk 参数。使用 Maven Central 上的 [ZXing Core 3.5.3](https://repo.maven.apache.org/maven2/com/google/zxing/core/3.5.3/core-3.5.3.jar)。脚本会核对 JAR 的 SHA-256 值。

1. 将下载的 JAR 和自己的签名密钥存放在项目目录之外。若已有用于这个应用的签名密钥，请继续使用。换用新密钥将无法覆盖安装旧版本。
2. 从仓库根目录运行以下命令，将示例中的 JAR 和密钥替换为自己的文件。签名口令由 Android SDK 的签名程序交互读取。
3. 确认 apksigner 校验成功。生成的 APK 与应用密钥均不应提交到源码仓库。

~~~sh
python android/build.py --zxing ../core-3.5.3.jar --ks ../local-signing.p12 --out ../shiji.apk
~~~

## 授权

本项目原生外壳使用仓库根目录的 MIT 许可证。ZXing Core 使用 Apache License 2.0，许可证和声明见 zxing-LICENSE.txt 与 zxing-NOTICE.txt。网页端第三方依赖保留相应许可证。
