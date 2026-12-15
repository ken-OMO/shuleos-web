"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { DashboardSection } from "@/components/dashboard/dashboard-primitives";
import { Button } from "@/components/ui/button";
import type { ApiEnvelope } from "@/features/dashboard/dashboard-contract";
import { useScopedQueryKey } from "@/features/dashboard/use-scoped-query-key";
import { apiClient } from "@/services/api/api-client";
import { ApiError } from "@/services/api/api-error";
import { useAuthStore } from "@/store/auth-store";

type Receipt = { id: string; receipt_number: string; payment_date: string };

export function PortalReceipts({ portal, learnerId }: { portal: "parent" | "learner"; learnerId?: string }) {
  const allowed = useAuthStore((state) => state.hasPermission(portal === "parent" ? "view_parent_fees" : "view_own_fees"));
  const endpoint = portal === "learner" ? "/learner/fees/receipts" : learnerId ? "/parent/children/" + encodeURIComponent(learnerId) + "/receipts" : null;
  const receipts = useQuery({
    queryKey: useScopedQueryKey(["portal-receipts", endpoint]),
    enabled: allowed && endpoint !== null,
    retry: (count, error) => count < 1 && !(error instanceof ApiError && error.status === 403),
    queryFn: async ({ signal }) => (await apiClient.get<ApiEnvelope<Receipt[]>>(endpoint!, { signal })).data.data,
  });
  const download = useMutation({
    mutationFn: async (receipt: Receipt) => {
      const { data } = await apiClient.get<Blob>(endpoint + "/" + encodeURIComponent(receipt.id) + "/pdf", { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = receipt.receipt_number + ".pdf";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });

  if (!allowed || !endpoint) return null;

  return <DashboardSection title="Recent fee receipts">
    {receipts.isPending && <p role="status">Loading receipts…</p>}
    {receipts.isError && <p role="alert">Receipts are unavailable. {!(receipts.error instanceof ApiError && receipts.error.status === 403) &&
      <Button variant="outline" onClick={() => void receipts.refetch()}>Retry</Button>}</p>}
    {receipts.isSuccess && (receipts.data.length ? <ul className="divide-y">
      {receipts.data.map((receipt) => <li className="flex flex-wrap items-center justify-between gap-2 py-2" key={receipt.id}>
        <div><p className="font-medium">{receipt.receipt_number}</p><time className="text-sm text-muted-foreground" dateTime={receipt.payment_date.slice(0, 10)}>{receipt.payment_date.slice(0, 10)}</time></div>
        <Button variant="outline" disabled={download.isPending} onClick={() => download.mutate(receipt)}>
          <Download aria-hidden="true" /> {download.isPending && download.variables?.id === receipt.id ? "Downloading…" : "Download PDF"}
        </Button>
      </li>)}
    </ul> : <p>No confirmed receipts are available.</p>)}
    {download.isError && <p role="alert">The receipt PDF could not be downloaded.</p>}
  </DashboardSection>;
}
