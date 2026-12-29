export function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert">
      {children ? <p className="border-l-4 border-ink py-1 pl-3 font-medium">{children}</p> : null}
    </div>
  );
}
