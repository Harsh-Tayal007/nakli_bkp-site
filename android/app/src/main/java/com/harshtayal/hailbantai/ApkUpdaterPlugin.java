package com.harshtayal.hailbantai;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "ApkUpdaterPlugin")
public class ApkUpdaterPlugin extends Plugin {

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String urlString = call.getString("url");
        if (urlString == null || urlString.isEmpty()) {
            call.reject("URL is required");
            return;
        }

        // Run download in background thread using Capacitor's standard executor
        getBridge().execute(() -> {
            try {
                URL url = new URL(urlString);
                HttpURLConnection connection = (HttpURLConnection) url.openConnection();
                connection.connect();

                int fileLength = connection.getContentLength();

                File apkFile = new File(getContext().getCacheDir(), "update.apk");
                if (apkFile.exists() && !apkFile.delete()) {
                    call.reject("Could not clear old APK cache");
                    return;
                }

                // Try-with-resources closes streams automatically
                try (InputStream input = new BufferedInputStream(connection.getInputStream(), 8192);
                     FileOutputStream output = new FileOutputStream(apkFile)) {

                    byte[] data = new byte[8192];
                    long total = 0;
                    int count;
                    int lastProgress = -1;

                    while ((count = input.read(data)) != -1) {
                        total += count;
                        output.write(data, 0, count);

                        if (fileLength > 0) {
                            int progress = (int) (total * 100 / fileLength);
                            if (progress > lastProgress) {
                                lastProgress = progress;
                                JSObject progressObj = new JSObject();
                                progressObj.put("progress", progress);
                                notifyListeners("downloadProgress", progressObj);
                            }
                        }
                    }
                    output.flush();
                }

                // Trigger package installation
                triggerInstall(apkFile, call);

            } catch (Exception e) {
                JSObject err = new JSObject();
                err.put("error", e.getMessage());
                notifyListeners("downloadError", err);
                call.reject("Download failed: " + e.getMessage(), e);
            }
        });
    }

    private void triggerInstall(File file, PluginCall call) {
        try {
            // Android 8.0+ Unknown sources install permission check
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (!getContext().getPackageManager().canRequestPackageInstalls()) {
                    Intent settingsIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getContext().getPackageName()));
                    settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(settingsIntent);
                    call.reject("Install permission not granted. User redirected to settings.");
                    return;
                }
            }

            Uri fileUri;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                String authority = getContext().getPackageName() + ".fileprovider";
                fileUri = FileProvider.getUriForFile(getContext(), authority, file);
            } else {
                fileUri = Uri.fromFile(file);
            }

            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(fileUri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            getContext().startActivity(intent);

            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to trigger installation: " + e.getMessage(), e);
        }
    }
}
