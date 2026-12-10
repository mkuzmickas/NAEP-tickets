export function PageContainer({
  children,
  wide,
}: {
  children: React.ReactNode;
  /** `wide` bumps the max-width from 1400px (the default for tables,
   *  detail pages, forms) to 1600px — used by the data-dense
   *  commercial pages (Dashboard, Vendors, Forecast) so side-by-side
   *  annual scope panels and wide tables have room to breathe on
   *  large desktop monitors without hitting excessive gutter. */
  wide?: boolean;
}) {
  const maxW = wide ? 'max-w-[1600px]' : 'max-w-[1400px]';
  return (
    <div className="h-full overflow-y-auto bg-[var(--page-bg)]">
      <div className={`${maxW} w-full mx-auto px-6 py-6`}>{children}</div>
    </div>
  );
}
