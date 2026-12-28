import HostedClientForm from "@/components/HostedClientForm";
export const metadata = {
  title: "Client clarification · ScopeLens",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return <HostedClientForm token={(await params).token} />;
}
