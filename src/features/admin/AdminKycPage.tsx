import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { KycStatus } from "@/components/ui/StatusBadge";
import { useApiData } from "@/hooks/useApiData";
import { useFeedback } from "@/contexts/FeedbackContext";
import { kycApi } from "@/services/kyc.api";
import { toClientError } from "@/lib/errors";
import { formatDateTime, titleCaseEnum } from "@/lib/format";
import { rejectKycSchema, type RejectKycValues } from "@/schemas/kyc";
import type { KycApplicationView } from "@/types/kyc";

export function AdminKycPage() {
  const { success, failure } = useFeedback();
  const queue = useApiData(
    () => kycApi.pending().then((data) => data.applications),
    [],
  );
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [action, setAction] = useState<"review" | "approve" | "reject" | null>(
    null,
  );
  const selected =
    queue.data?.find((item) => item.id === selectedId) ??
    queue.data?.[0] ??
    null;

  const form = useForm<RejectKycValues>({
    resolver: zodResolver(rejectKycSchema),
    defaultValues: { reason: "" },
  });

  async function runDecision(kind: "review" | "approve" | "reject") {
    if (!selected) return;
    setBusy(kind);
    try {
      if (kind === "reject") {
        const values = form.getValues();
        await kycApi.reject(selected.id, values.reason);
        form.reset({ reason: "" });
      } else if (kind === "review") {
        await kycApi.review(selected.id);
      } else {
        await kycApi.approve(selected.id);
      }
      success(`KYC ${kind === "review" ? "marked under review" : `${kind}d`}.`);
      setAction(null);
      setSelectedId("");
      await queue.reload();
    } catch (cause) {
      failure(toClientError(cause).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">KYC review queue</h1>
          <p className="page-sub">
            Pending and under-review applications, oldest first. Approval
            activates the account.
          </p>
        </div>
      </div>

      {queue.loading ? (
        <span className="skeleton" style={{ width: "100%" }} />
      ) : null}
      {queue.error ? (
        <div className="empty" role="alert">
          <p className="empty-title">Queue could not be loaded</p>
          <p>{toClientError(queue.error).message}</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={queue.reload}
          >
            Try again
          </button>
        </div>
      ) : null}

      {queue.data && !queue.data.length ? (
        <div className="empty">
          <p className="empty-title">The queue is clear</p>
          <p>No applications are pending or under review.</p>
        </div>
      ) : null}

      <div className="split">
        <section className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <h2 className="section-title">Applications</h2>
          </div>
          {queue.data && queue.data.length ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">PAN</th>
                  <th scope="col">Submitted</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="visually-hidden">Select</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {queue.data.map((application) => (
                  <tr key={application.id} data-clickable="true">
                    <td className="mono-id">{application.panMasked}</td>
                    <td>
                      {formatDateTime(
                        application.submittedAt ?? application.createdAt,
                      )}
                    </td>
                    <td>
                      <KycStatus status={application.status} />
                    </td>
                    <td className="num">
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        onClick={() => setSelectedId(application.id)}
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </section>

        <section className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <h2 className="section-title">Application detail</h2>
          </div>
          {selected ? (
            <ApplicationDetail application={selected} />
          ) : (
            <div className="empty">
              <p className="empty-title">No application selected</p>
              <p>Choose one from the queue to review its details.</p>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={action === "review" || action === "approve"}
        title={
          action === "review" ? "Start review?" : "Approve this application?"
        }
        description={
          action === "review"
            ? "The application moves from pending to under review. No account changes are made."
            : "Approval verifies the application, activates the account and schedules customer notifications."
        }
        confirmLabel={action === "review" ? "Start review" : "Approve KYC"}
        tone="primary"
        busy={!!busy}
        onConfirm={() => void runDecision(action!)}
        onCancel={() => setAction(null)}
      />

      {action === "reject" && selected ? (
        <div className="panel" style={{ marginTop: "16px" }}>
          <FormProvider {...form}>
            <form
              onSubmit={form.handleSubmit(() => runDecision("reject"))}
              noValidate
            >
              <Field<RejectKycValues>
                name="reason"
                label="Rejection reason"
                multiline
                required
                help="Between 3 and 500 characters. Saved to the application history."
              />
              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn-danger"
                  disabled={busy === "reject"}
                >
                  Submit rejection
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => setAction(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </FormProvider>
        </div>
      ) : null}
    </>
  );
}

function ApplicationDetail({
  application,
}: {
  application: KycApplicationView;
}) {
  return (
    <>
      <div className="panel panel-tight">
        <div className="row-between">
          <strong>{application.panMasked}</strong>
          <KycStatus status={application.status} />
        </div>
        <dl className="definition-grid" style={{ marginTop: "16px" }}>
          <div>
            <dt>Account id</dt>
            <dd className="mono-id">{application.accountId}</dd>
          </div>
          <div>
            <dt>Date of birth</dt>
            <dd>{application.dateOfBirth.slice(0, 10)}</dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd>
              {application.address.addressLine1}, {application.address.city},{" "}
              {application.address.state} {application.address.postalCode}
            </dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{application.address.email}</dd>
          </div>
          <div>
            <dt>Documents</dt>
            <dd>{application.documentIds.length} recorded</dd>
          </div>
        </dl>
        <p className="small muted" style={{ marginTop: "12px" }}>
          Document contents are not returned by the API. Only document ids are
          available here.
        </p>
      </div>
      <div className="section">
        <div className="section-head">
          <h2 className="section-title">History</h2>
        </div>
        <ul className="timeline">
          {application.history.map((entry, index) => (
            <li key={`${entry.at}-${index}`}>
              <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
              <span>
                {titleCaseEnum(entry.action)}: {entry.from.replaceAll("_", " ")}{" "}
                to {entry.to.replaceAll("_", " ")}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
