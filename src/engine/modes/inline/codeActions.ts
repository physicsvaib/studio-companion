import * as vscode from 'vscode';

export class StudioCodeActionProvider implements vscode.CodeActionProvider {
  public static readonly providedCodeActionKinds = [
    vscode.CodeActionKind.QuickFix,
    vscode.CodeActionKind.Refactor,
  ];

  provideCodeActions(
    _document: vscode.TextDocument,
    range: vscode.Range | vscode.Selection,
    context: vscode.CodeActionContext
  ): vscode.CodeAction[] {
    const actions: vscode.CodeAction[] = [];

    if (context.diagnostics.length > 0) {
      const fix = new vscode.CodeAction(
        'Studio Companion: Fix diagnostics in selection',
        vscode.CodeActionKind.QuickFix
      );
      const messages = context.diagnostics
        .map((d) => `Line ${d.range.start.line + 1}: ${d.message}`)
        .join('; ');
      fix.command = {
        command: 'studioCompanion.askWithContext',
        title: 'Fix with Studio Companion',
        arguments: [`Fix the following diagnostics in the attached code: ${messages}`],
      };
      actions.push(fix);
    }

    if (!range.isEmpty) {
      const explain = new vscode.CodeAction(
        'Studio Companion: Explain selection',
        vscode.CodeActionKind.Refactor
      );
      explain.command = {
        command: 'studioCompanion.askWithContext',
        title: 'Explain selection',
        arguments: ['Explain what this selected code does and point out any potential bugs.'],
      };
      actions.push(explain);

      const refactor = new vscode.CodeAction(
        'Studio Companion: Refactor selection',
        vscode.CodeActionKind.Refactor
      );
      refactor.command = {
        command: 'studioCompanion.askWithContext',
        title: 'Refactor selection',
        arguments: ['Refactor this selected code for clarity and maintainability.'],
      };
      actions.push(refactor);
    }

    return actions;
  }
}
