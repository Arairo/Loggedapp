// Where someone was heading before they had to sign in. Kept in a short cookie, never in an address.
export const NEXT = "logged-next";
export const nextCookie = { path: "/", maxAge: 3600, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" } as const;

/** Only pages inside Logged. Anything else, such as another site's address, becomes the home page. */
export const safeNext = (value: string | undefined) => (value && /^\/(join|projects|add|search|year|account)([/?][\w\-/?=&%.]*)?$/.test(value) ? value : "/");
