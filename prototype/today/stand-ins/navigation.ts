export const useRouter = () => ({ push: (to: string) => void dispatchEvent(new CustomEvent("go", { detail: to })), refresh() {} });
export const usePathname = () => "/";
export const unstable_rethrow = () => {};
