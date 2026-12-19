import { spawn } from 'child_process';

function spawnDetached(cmd: string, args: string[]): void {
  try {
    const child = spawn(cmd, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.on('error', (err) => {
      console.warn('[osNotify] notification binary unavailable:', err.message);
    });
    child.unref();
  } catch (err) {
    console.warn('[osNotify] spawn failed:', err);
  }
}

export function sendOsNotification(
  title: string,
  body: string,
  level: 'info' | 'warn' = 'info'
): void {
  const cleanTitle = title.replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
  const cleanBody = body.replace(/[\r\n]+/g, ' ').trim().slice(0, 220);
  if (!cleanBody) return;

  if (process.platform === 'linux') {
    const args = ['-a', 'Studio Companion'];
    if (level === 'warn') args.push('-u', 'critical');
    args.push(cleanTitle, cleanBody);
    spawnDetached('notify-send', args);
    return;
  }

  if (process.platform === 'win32') {
    const esc = (s: string) => s.replace(/'/g, "''");
    const psScript = [
      "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null;",
      "$xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02);",
      `$xml.GetElementsByTagName('text')[0].AppendChild($xml.CreateTextNode('${esc(cleanTitle)}')) > $null;`,
      `$xml.GetElementsByTagName('text')[1].AppendChild($xml.CreateTextNode('${esc(cleanBody)}')) > $null;`,
      "$toast = [Windows.UI.Notifications.ToastNotification]::new($xml);",
      "[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('Visual Studio Code').Show($toast);",
    ].join(' ');
    spawnDetached('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', psScript]);
    return;
  }

  if (process.platform === 'darwin') {
    const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    spawnDetached('osascript', ['-e', `display notification "${esc(cleanBody)}" with title "${esc(cleanTitle)}"`]);
  }
}
