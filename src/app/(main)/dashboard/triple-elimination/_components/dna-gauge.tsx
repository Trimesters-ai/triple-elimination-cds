export function DnaGauge() {
  return (
    <figure className="space-y-2">
      <figcaption className="text-muted-foreground text-xs">HBV DNA for this pregnancy</figcaption>
      <div
        aria-label="A track with the cited line at 200,000 IU per mL. The tenofovir side sits past that line."
        className="bg-muted relative h-3 rounded-full"
        role="img"
      >
        <div className="bg-primary/25 absolute inset-y-0 left-0 w-2/3 rounded-l-full" />
        <div className="bg-primary absolute inset-y-0 right-0 w-1/3 rounded-r-full" />
        <div className="bg-foreground absolute top-1/2 left-2/3 h-5 w-0.5 -translate-x-1/2 -translate-y-1/2" />
      </div>
      <div className="text-muted-foreground flex justify-between text-[11px]">
        <span>Before the line</span>
        <span>200,000 IU/mL</span>
        <span>Tenofovir side</span>
      </div>
    </figure>
  );
}
