import { ToolPack, ToolRegistry, defaultToolRegistry } from '../tools/registry';

export interface SlashCommandExtension {
  command: string;
  description: string;
  run: (arg: string) => Promise<string | void>;
}

export interface StudioExtension {
  id: string;
  name: string;
  version?: string;
  toolPacks?: ToolPack[];
  slashCommands?: SlashCommandExtension[];
}

export class ExtensionRegistry {
  private readonly extensions = new Map<string, StudioExtension>();
  private readonly commands = new Map<string, SlashCommandExtension>();

  register(ext: StudioExtension, toolRegistry: ToolRegistry = defaultToolRegistry): void {
    this.extensions.set(ext.id, ext);
    for (const pack of ext.toolPacks ?? []) {
      toolRegistry.registerPack(pack);
    }
    for (const cmd of ext.slashCommands ?? []) {
      this.commands.set(cmd.command.replace(/^\//, '').toLowerCase(), cmd);
    }
  }

  getExtension(id: string): StudioExtension | undefined {
    return this.extensions.get(id);
  }

  listExtensions(): StudioExtension[] {
    return Array.from(this.extensions.values());
  }

  getSlashCommand(name: string): SlashCommandExtension | undefined {
    return this.commands.get(name.replace(/^\//, '').toLowerCase());
  }

  listSlashCommands(): SlashCommandExtension[] {
    return Array.from(this.commands.values());
  }
}

export const extensionRegistry = new ExtensionRegistry();
