export function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert">
      {children ? <p className="say py-1 text-xl leading-tight!">{children}</p> : null}
    </div>
  );
}
