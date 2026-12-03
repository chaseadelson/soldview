import OrderFlow from "@/components/OrderFlow";

/** /order — the guided 5-step booking flow (spec §6). */
export default function OrderPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <OrderFlow />
    </div>
  );
}
