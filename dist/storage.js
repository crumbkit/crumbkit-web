/** The values the browser refused to keep, by area and key, which last until the page reloads. */
const memory = { local: new Map(), session: new Map() };
/** Returns the browser's storage for `area`. It throws when the page may not reach it. */
function storage(area) {
    const found = area === "local" ? localStorage : sessionStorage;
    if (found === undefined) {
        throw new TypeError(`this page has no ${area} storage`);
    }
    return found;
}
/**
 * Returns the value under `key` in `area`, read through `schema`. A value
 * is stored as JSON. A value stored as bare text, as an app may have stored
 * it before it used this module, is read as that text when the JSON reading
 * fails the schema.
 */
export function store(key, schema, area) {
    const decode = (text) => {
        try {
            const parsed = schema.safeParse(JSON.parse(text));
            if (parsed.success) {
                return parsed.data;
            }
        }
        catch {
            // The text is not JSON, so it is read as bare text below.
        }
        const bare = schema.safeParse(text);
        return bare.success ? bare.data : undefined;
    };
    return {
        read: () => {
            let text = memory[area].get(key) ?? null;
            if (text === null) {
                try {
                    text = storage(area).getItem(key);
                }
                catch {
                    text = null;
                }
            }
            return text === null ? undefined : decode(text);
        },
        write: (value) => {
            const text = JSON.stringify(value);
            try {
                storage(area).setItem(key, text);
                memory[area].delete(key);
                return true;
            }
            catch {
                memory[area].set(key, text);
                return false;
            }
        },
        remove: () => {
            memory[area].delete(key);
            try {
                storage(area).removeItem(key);
            }
            catch {
                // Nothing was kept.
            }
        },
    };
}
