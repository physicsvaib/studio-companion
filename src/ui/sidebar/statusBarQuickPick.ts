import * as vscode from 'vscode';
import { MENU_CATEGORIES, type MenuCategory, type MenuEntry } from './statusBarMenuData';

interface CategoryPickItem extends vscode.QuickPickItem {
  categoryId?: string;
  isSearchAll?: boolean;
}

export function stripCodicon(label: string): string {
  return label.replace(/^\$\([^)]+\)\s*/, '');
}

export async function pickMenuEntry(
  title: string,
  placeholder: string,
  items: MenuEntry[],
): Promise<'back' | 'done'> {
  return new Promise((resolve) => {
    const qp = vscode.window.createQuickPick<MenuEntry>();
    qp.title = title;
    qp.placeholder = placeholder;
    qp.items = items;
    qp.matchOnDescription = true;
    qp.matchOnDetail = true;
    qp.buttons = [vscode.QuickInputButtons.Back];

    let settled = false;
    const finish = (outcome: 'back' | 'done') => {
      if (settled) return;
      settled = true;
      qp.dispose();
      resolve(outcome);
    };

    qp.onDidTriggerButton((btn) => {
      if (btn === vscode.QuickInputButtons.Back) finish('back');
    });
    qp.onDidAccept(async () => {
      const selected = qp.selectedItems[0];
      if (!selected?.commandId) return;
      finish('done');
      await vscode.commands.executeCommand(selected.commandId, ...(selected.args ?? []));
    });
    qp.onDidHide(() => finish('done'));
    qp.show();
  });
}

export function buildAllCommandsItems(): MenuEntry[] {
  const items: MenuEntry[] = [];
  for (const cat of MENU_CATEGORIES) {
    items.push({ label: stripCodicon(cat.label), kind: vscode.QuickPickItemKind.Separator });
    for (const item of cat.items) {
      items.push({ ...item, detail: stripCodicon(cat.label) });
    }
  }
  return items;
}

export async function pickMenuCategory(): Promise<MenuCategory | 'all' | undefined> {
  return new Promise((resolve) => {
    const qp = vscode.window.createQuickPick<CategoryPickItem>();
    qp.title = 'Studio Companion';
    qp.placeholder = 'Choose a category (or Search All Commands)...';
    qp.matchOnDescription = true;
    qp.matchOnDetail = true;
    qp.items = [
      ...MENU_CATEGORIES.map((c) => ({ label: c.label, description: c.description, detail: c.detail, categoryId: c.id })),
      { label: '', kind: vscode.QuickPickItemKind.Separator },
      { label: '$(search) Search All Commands', description: '23 actions', detail: 'Filter across every Studio Companion command at once', isSearchAll: true },
    ];

    let settled = false;
    const finish = (val: MenuCategory | 'all' | undefined) => {
      if (settled) return;
      settled = true;
      qp.dispose();
      resolve(val);
    };

    qp.onDidAccept(() => {
      const selected = qp.selectedItems[0];
      if (!selected) return;
      if (selected.isSearchAll) { finish('all'); return; }
      finish(MENU_CATEGORIES.find((c) => c.id === selected.categoryId));
    });
    qp.onDidHide(() => finish(undefined));
    qp.show();
  });
}
