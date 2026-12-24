// What an extension for Lamhix is made of and can use, for editors and TypeScript.
// docs/extensions.md in the Lamhix repository explains it.

declare namespace Lamhix {
  /** A row in the list. */
  interface Item {
    title: string;
    /** Smaller, under the title. */
    subtitle?: string;
    /** An emoji; the extension's own when left out. */
    icon?: string;
    /** What Enter does; copies the title when left out. */
    action?: Action;
  }

  type Action =
    | { type: "copy"; text: string }
    /** Pastes the text where you were typing. */
    | { type: "paste"; text: string }
    /** Opens a web address (https:// or http://). */
    | { type: "open"; target: string }
    /** Calls the extension's `action` with this id. */
    | { type: "run"; id: string };

  /** `export function search`: the rows for what was typed after the keyword. */
  type Search = (query: string) => Item[] | Promise<Item[]>;

  /**
   * `export function action`: Enter on a row whose action is "run". New rows replace the
   * old ones; with nothing to return, Lamhix closes.
   */
  type Act = (id: string, query: string) => Item[] | void | Promise<Item[] | void>;

  interface Storage {
    /** What was set under this key, also in an earlier run, or undefined. */
    get(key: string): any;
    /** Keeps anything JSON can hold. 1 MB in all. */
    set(key: string, value: unknown): void;
    remove(key: string): void;
    keys(): string[];
  }

  interface Response {
    /** Whether the status is 200 to 299. */
    ok: boolean;
    status: number;
    /** The address that answered, after redirects. */
    url: string;
    headers: { get(name: string): string | null };
    text(): Promise<string>;
    json(): Promise<any>;
  }

  interface RequestOptions {
    method?: string;
    headers?: Record<string, string> | [string, string][];
    body?: string;
  }
}

declare const lamhix: {
  /** Remembers things between uses, in a file in the extension's folder. */
  readonly storage: Lamhix.Storage;
};

/** Asks one of the `sites` in extension.toml, over https. */
declare function fetch(url: string, options?: Lamhix.RequestOptions): Promise<Lamhix.Response>;

declare function setTimeout(run: (...args: any[]) => void, ms?: number, ...args: any[]): number;
declare function clearTimeout(id: number | undefined): void;

/** Goes to Lamhix's log. */
declare var console: Record<"log" | "info" | "debug" | "warn" | "error", (...values: any[]) => void>;
