import { useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, FileCheck2 } from "lucide-react";
import { Field } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { KycStatus } from "@/components/ui/StatusBadge";
import { useApiData } from "@/hooks/useApiData";
import { useAdminKycUpdate } from "@/hooks/useFinancialUpdate";
import { useFeedback } from "@/contexts/feedback-context";
import { kycApi } from "@/services/kyc.api";
import { toClientError } from "@/lib/errors";
import { formatDateTime, titleCaseEnum } from "@/lib/format";
import { rejectKycSchema, type RejectKycValues } from "@/schemas/kyc";
import type { KycApplicationView } from "@/types/kyc";

type Decision = "review" | "approve" | "reject";

interface DocumentLink {
  documentId: string;
  url: string;
  expiresInSeconds: number;
}

export function AdminKycPage() {
  const { success, failure } = useFeedback();
  const queue = useApiData(
    () => kycApi.pending().then((data) => data.applications),
    [],
  );
  useAdminKycUpdate(queue.reload);
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [action, setAction] = useState<Decision | null>(null);
  const [documentLink, setDocumentLink] = useState<DocumentLink | null>(null);
  const [documentBusy, setDocumentBusy] = useState("");
  const [documentError, setDocumentError] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement>(null);
  const selected = queue.data?.find((item) => item.id === selectedId) ?? null;

  const form = useForm<RejectKycValues>({
    resolver: zodResolver(rejectKycSchema),
    defaultValues: { reason: "" },
  });

  function openApplication(id: string) {
    setSelectedId(id);
    setDocumentLink(null);
    setDocumentError(null);
    setAction(null);
    form.reset({ reason: "" });
    // On narrow screens the detail panel is below the table.
    requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({ block: "start" });
      detailRef.current?.focus({ preventScroll: true });
    });
  }

  async function openDocument(documentId: string) {
    if (!selected) return;
    setDocumentBusy(documentId);
    setDocumentError(null);
    setDocumentLink(null);
    try {
      const link = await kycApi.documentUrl(selected.id, documentId);
      setDocumentLink({ documentId, ...link });
    } catch (cause) {
      const message = toClientError(cause).message;
      setDocumentError(message);
      failure(message);
    } finally {
      setDocumentBusy("");
    }
  }

  async function runDecision(kind: Decision) {
    if (!selected) return;
    setBusy(kind);
    try {
      if (kind === "reject") {
        await kycApi.reject(selected.id, form.getValues().reason);
        form.reset({ reason: "" });
      } else if (kind === "review") {
        await kycApi.review(selected.id);
      } else {
        await kycApi.approve(selected.id);
      }
      success(`KYC ${kind === "review" ? "marked under review" : `${kind}d`}.`);
      setAction(null);
      setSelectedId("");
      setDocumentLink(null);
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
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Applications</h2>
            <span className="section-note">
              {queue.data?.length
                ? `${queue.data.length} in queue`
                : "Choose an application to review"}
            </span>
          </div>
          {queue.data && queue.data.length ? (
            <div className="table-wrap">
              <table className="data-table" data-cards="true">
                <thead>
                  <tr>
                    <th scope="col">PAN</th>
                    <th scope="col">Submitted</th>
                    <th scope="col">Status</th>
                    <th scope="col">
                      <span className="visually-hidden">Open application</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {queue.data.map((application) => {
                    const label = `Open application ${application.panMasked} for review`;
                    return (
                      <tr
                        key={application.id}
                        data-clickable="true"
                        data-selected={
                          selectedId === application.id ? "true" : undefined
                        }
                      >
                        <td className="mono-id" data-label="PAN">
                          {application.panMasked}
                        </td>
                        <td data-label="Submitted">
                          {formatDateTime(
                            application.submittedAt ?? application.createdAt,
                          )}
                        </td>
                        <td data-label="Status">
                          <KycStatus status={application.status} />
                        </td>
                        <td className="num" data-label="Action">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            title={label}
                            aria-label={label}
                            aria-pressed={selectedId === application.id}
                            onClick={() => openApplication(application.id)}
                          >
                            <Eye size={14} aria-hidden="true" />
                            Open review
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <section
          className="section"
          ref={detailRef}
          tabIndex={-1}
          aria-label="Application detail"
        >
          <div className="section-head">
            <h2 className="section-title">Application detail</h2>
          </div>
          {selected ? (
            <ApplicationDetail
              application={selected}
              busy={busy}
              action={action}
              documentLink={documentLink}
              documentBusy={documentBusy}
              documentError={documentError}
              onDecision={setAction}
              onOpenDocument={(id) => void openDocument(id)}
            />
          ) : (
            <div className="empty">
              <p className="empty-title">No application selected</p>
              <p>
                Choose <strong>Open review</strong> on an application to inspect
                its details, documents and history.
              </p>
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
        <div className="panel">
          <h2 className="section-title">Reject application</h2>
          <p className="small muted">
            The reason is saved to the application history and shown to the
            customer.
          </p>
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
                  className="btn btn-secondary"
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
  busy,
  action,
  documentLink,
  documentBusy,
  documentError,
  onDecision,
  onOpenDocument,
}: {
  application: KycApplicationView;
  busy: string | null;
  action: Decision | null;
  documentLink: DocumentLink | null;
  documentBusy: string;
  documentError: string | null;
  onDecision: (decision: Decision) => void;
  onOpenDocument: (documentId: string) => void;
}) {
  return (
    <>
      <div className="panel panel-tight">
        <div className="row-between">
          <strong className="figure">{application.panMasked}</strong>
          <KycStatus status={application.status} />
        </div>
        <dl className="definition-grid">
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
        </dl>

        <div className="section-head">
          <h3 className="section-title">Documents</h3>
          <span className="section-note">
            {application.documentIds.length
              ? `${application.documentIds.length} recorded`
              : "None uploaded"}
          </span>
        </div>
        {application.documentIds.length ? (
          <ul className="link-list">
            {application.documentIds.map((documentId, index) => (
              <li key={documentId}>
                <span>
                  <strong>Document {index + 1}</strong>
                  <span className="row-sub mono-id">{documentId}</span>
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  title="Open a short-lived signed link to inspect this document"
                  aria-label={`View document ${index + 1} in a new tab`}
                  disabled={documentBusy === documentId}
                  aria-disabled={documentBusy === documentId}
                  onClick={() => onOpenDocument(documentId)}
                >
                  {documentBusy === documentId ? (
                    <span className="spinner" aria-hidden="true" />
                  ) : (
                    <FileCheck2 size={14} aria-hidden="true" />
                  )}
                  View document
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">
            No documents were uploaded with this application.
          </p>
        )}
        <p className="small muted">
          Documents open in a new tab through a short-lived signed link. Only
          document ids are stored on this screen.
        </p>
        {documentLink ? (
          <p className="small" role="status">
            <strong>Signed link ready.</strong>{" "}
            <a
              href={documentLink.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open document {documentLink.documentId.slice(-6)} in a new tab ↗
            </a>{" "}
            — valid for {Math.round(documentLink.expiresInSeconds / 60)} min.
          </p>
        ) : null}
        {documentError ? (
          <div className="form-error" role="alert">
            The document could not be opened: {documentError}
          </div>
        ) : null}

        <div className="section-head">
          <h3 className="section-title">Decision</h3>
        </div>
        <p className="small muted">
          Review the details and documents above before deciding. Approval
          verifies the customer and activates the account.
        </p>
        <div className="form-actions">
          <button
            type="button"
            className="btn btn-secondary"
            title="Mark this application as under review without changing the account"
            disabled={!!busy}
            aria-disabled={!!busy}
            onClick={() => onDecision("review")}
          >
            Start review
          </button>
          <button
            type="button"
            className="btn btn-primary"
            title="Approve KYC and activate the account"
            disabled={!!busy || action === "reject"}
            aria-disabled={!!busy || action === "reject"}
            onClick={() => onDecision("approve")}
          >
            <FileCheck2 size={16} aria-hidden="true" />
            Approve KYC
          </button>
          <button
            type="button"
            className="btn btn-danger"
            title="Reject this application and require a reason"
            disabled={!!busy || action === "reject"}
            aria-disabled={!!busy || action === "reject"}
            onClick={() => onDecision("reject")}
          >
            Reject
          </button>
        </div>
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
