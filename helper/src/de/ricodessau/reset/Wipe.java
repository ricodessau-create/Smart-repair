package de.ricodessau.reset;

import android.app.admin.DevicePolicyManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Löst den Werksreset aus. Der Schutz gegen Diebstahl (FRP) bleibt unangetastet. */
public class Wipe extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        DevicePolicyManager policy = (DevicePolicyManager) context.getSystemService(Context.DEVICE_POLICY_SERVICE);
        if (!policy.isDeviceOwnerApp(context.getPackageName())) {
            setResultData("NOT_OWNER");
            return;
        }
        try {
            policy.wipeData(0);
            setResultData("OK");
        } catch (RuntimeException error) {
            setResultData("ERROR " + error.getMessage());
        }
    }
}
