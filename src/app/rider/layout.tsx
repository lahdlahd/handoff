import { RiderProvider, RiderShell } from "@/components/rider";

export default function RiderLayout({ children }: { children: React.ReactNode }) {
  return (
    <RiderProvider>
      <RiderShell>{children}</RiderShell>
    </RiderProvider>
  );
}
