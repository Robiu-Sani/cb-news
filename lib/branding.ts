export const ENV_APP_NAME = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "";
export const ENV_APP_SHORT_NAME =
  process.env.NEXT_PUBLIC_APP_SHORT_NAME?.trim() || "";
export const APP_NAME = ENV_APP_NAME || "Code Biruni";
export const APP_SHORT_NAME = ENV_APP_SHORT_NAME || ENV_APP_NAME || APP_NAME;
export const APP_LOGO = process.env.NEXT_PUBLIC_APP_LOGO?.trim() || "";
