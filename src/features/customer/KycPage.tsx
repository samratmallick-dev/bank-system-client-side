import { useRef, useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field } from "@/components/ui/Field";
import { KycStatus } from "@/components/ui/StatusBadge";
import { useApiData } from "@/hooks/useApiData";
import { useFeedback } from "@/contexts/FeedbackContext";
import { accountsApi } from "@/services/accounts.api";
import { kycApi } from "@/services/kyc.api";
import { fieldErrorsToForm, toClientError } from "@/lib/errors";
import { formatDate, titleCaseEnum } from "@/lib/format";
import {
  documentUploadSchema,
  submitKycSchema,
  type DocumentUploadValues,
  type SubmitKycValues,
} from "@/schemas/kyc";
import {
  KYC_DOCUMENT_TYPES,
  isSubmittedKyc,
  type KycDocumentView,
  type KycStatusResult,
} from "@/types/kyc";

const ACCEPTED_MIME = new Set(["application/pdf", "image/jpeg", "image/png"]);
const MAX_BYTES = 1024 * 1024;

export function KycPage() {
  const { success, failure } = useFeedback();
  const [status, setStatus] = useState<KycStatusResult | null>(null);
  const [uploaded, setUploaded] = useState<KycDocumentView[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const submitting = useRef(false);
  const uploading = useRef(false);

  const accounts = useApiData(
    () => accountsApi.list().then((data) => data.accounts),
    [],
  );
  const statusData = useApiData(
    () => kycApi.status().then((data) => data.kyc),
    [],
  );
  const current = status ?? statusData.data;
  const application = current && isSubmittedKyc(current) ? current : null;

  const form = useForm<SubmitKycValues>({
    resolver: zodResolver(submitKycSchema),
    defaultValues: {
      accountId: "",
      panNumber: "",
      dateOfBirth: "",
      address: {
        addressLine1: "",
        addressLine2: "",
        city: "",
        state: "",
        postalCode: "",
        email: "",
      },
    },
    mode: "onBlur",
  });

  const uploadForm = useForm<DocumentUploadValues>({
    resolver: zodResolver(documentUploadSchema),
    defaultValues: {
      applicationId: "",
      documentType: "PAN_CARD",
      mimeType: "application/pdf",
      fileName: "",
      contentBase64: "",
    },
    mode: "onBlur",
  });

  async function onSubmit(values: SubmitKycValues) {
    if (submitting.current) return;
    submitting.current = true;
    setSubmitError(null);
    try {
      const data = await kycApi.submit({
        accountId: values.accountId,
        panNumber: values.panNumber.toUpperCase(),
        dateOfBirth: values.dateOfBirth,
        address: {
          addressLine1: values.address.addressLine1,
          addressLine2: values.address.addressLine2 || undefined,
          city: values.address.city,
          state: values.address.state,
          postalCode: values.address.postalCode,
          email: values.address.email,
        },
      });
      setStatus(data.application);
      uploadForm.setValue("applicationId", data.application.id);
      success("KYC submitted for verification.");
    } catch (cause) {
      const error = toClientError(cause);
      fieldErrorsToForm<keyof SubmitKycValues>(error.fieldErrors).forEach(
        ({ name, message }) => form.setError(name, { message }),
      );
      setSubmitError(error.message);
      failure(error.message);
    } finally {
      submitting.current = false;
    }
  }

  async function onUpload(values: DocumentUploadValues) {
    if (uploading.current) return;
    uploading.current = true;
    setUploadError(null);
    try {
      const data = await kycApi.uploadDocument({
        applicationId: values.applicationId,
        documentType: values.documentType,
        mimeType: values.mimeType ?? "application/octet-stream",
        fileName: values.fileName,
        contentBase64: values.contentBase64,
      });
      setUploaded((current) => [data.document, ...current]);
      success("Document uploaded.");
      uploadForm.setValue("contentBase64", "");
      uploadForm.setValue("fileName", "");
    } catch (cause) {
      const error = toClientError(cause);
      setUploadError(error.message);
      failure(error.message);
    } finally {
      uploading.current = false;
    }
  }

  function pickFile(file: File | undefined, onChange: (value: string) => void) {
    if (!file) return;
    setUploadError(null);
    if (!ACCEPTED_MIME.has(file.type)) {
      setUploadError("Only PDF, JPEG and PNG documents are accepted.");
      return;
    }
    if (file.size < 1 || file.size > MAX_BYTES) {
      setUploadError(
        "Choose a file under 1 MB. The API accepts JSON with base64 content.",
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      onChange(base64);
      uploadForm.setValue("fileName", file.name);
      uploadForm.setValue("mimeType", file.type as DocumentUploadValues["mimeType"]);
    };
    reader.onerror = () => setUploadError("The file could not be read.");
    reader.readAsDataURL(file);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">KYC verification</h1>
          <p className="page-sub">
            Submit your identity details, then add the supporting documents.
          </p>
        </div>
        {current ? <KycStatus status={current.status} /> : null}
      </div>

      <div className="stat-row">
        <div className="stat">
          <div className="stat-value sm">
            {application?.status.replaceAll("_", " ") ?? "Not submitted"}
          </div>
          <div className="stat-label">Application status</div>
        </div>
        <div className="stat">
          <div className="stat-value sm">
            {application
              ? application.documentIds.length + uploaded.length
              : uploaded.length}
          </div>
          <div className="stat-label">Documents recorded</div>
        </div>
        <div className="stat">
          <div className="stat-value sm">
            {application?.rejectionReason ?? "—"}
          </div>
          <div className="stat-label">Reviewer note</div>
        </div>
      </div>

      <div className="split">
        <section className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <h2 className="section-title">Identity details</h2>
          </div>
          {submitError ? (
            <div className="form-error" role="alert">
              {submitError}
            </div>
          ) : null}
          {application?.rejectionReason ? (
            <div className="notice notice-warning">
              Your previous application was rejected. Correct the details and
              submit again.
            </div>
          ) : null}
          <FormProvider {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="kyc-account">
                    Account <span className="req">*</span>
                  </label>
                  <select
                    id="kyc-account"
                    value={form.watch("accountId")}
                    onChange={(event) =>
                      form.setValue("accountId", event.target.value, {
                        shouldValidate: true,
                      })
                    }
                    aria-invalid={
                      form.formState.errors.accountId ? true : undefined
                    }
                  >
                    <option value="">Select an account</option>
                    {accounts.data?.map((account) => (
                      <option key={account.id} value={account.id}>
                        {titleCaseEnum(account.accountType)},{" "}
                        {account.accountNumber}
                      </option>
                    ))}
                  </select>
                  <span className="field-help">
                    {form.formState.errors.accountId?.message ??
                      "KYC applies to one account."}
                  </span>
                </div>
                <Field<SubmitKycValues>
                  name="panNumber"
                  label="PAN"
                  required
                  placeholder="ABCDE1234F"
                />
                <Field<SubmitKycValues>
                  name="dateOfBirth"
                  label="Date of birth"
                  type="date"
                  required
                />
                <Field<SubmitKycValues>
                  name="address.addressLine1"
                  label="Address line 1"
                  className="span-2"
                  required
                />
                <Field<SubmitKycValues>
                  name="address.addressLine2"
                  label="Address line 2"
                  className="span-2"
                />
                <Field<SubmitKycValues>
                  name="address.city"
                  label="City"
                  required
                />
                <Field<SubmitKycValues>
                  name="address.state"
                  label="State"
                  required
                />
                <Field<SubmitKycValues>
                  name="address.postalCode"
                  label="Postal code"
                  required
                />
                <Field<SubmitKycValues>
                  name="address.email"
                  label="Email for this application"
                  type="email"
                  required
                />
              </div>
              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={form.formState.isSubmitting}
                >
                  {form.formState.isSubmitting ? (
                    <span className="spinner" aria-hidden="true" />
                  ) : null}
                  {application
                    ? "Resubmit for verification"
                    : "Submit for verification"}
                </button>
              </div>
            </form>
          </FormProvider>
        </section>

        <div>
          <section className="section" style={{ marginTop: 0 }}>
            <div className="section-head">
              <h2 className="section-title">Documents</h2>
            </div>
            <div className="notice">
              Accepted: PAN card, Aadhaar, passport, voter ID or address proof
              as PDF, JPEG or PNG. Send one file per upload. Files must be under
              1 MB for the JSON API.
            </div>
            {uploadError ? (
              <div className="form-error" role="alert">
                {uploadError}
              </div>
            ) : null}
            {!application ? (
              <p className="small muted" style={{ marginTop: "12px" }}>
                Submit your identity details before uploading documents.
              </p>
            ) : (
              <FormProvider {...uploadForm}>
                <form
                  onSubmit={uploadForm.handleSubmit(onUpload)}
                  noValidate
                  style={{ marginTop: "16px" }}
                >
                  <div className="form-grid">
                    <div className="field span-2">
                      <label htmlFor="document-type">Document type</label>
                      <select
                        id="document-type"
                        value={uploadForm.watch("documentType")}
                        onChange={(event) =>
                          uploadForm.setValue(
                            "documentType",
                            event.target
                              .value as DocumentUploadValues["documentType"],
                          )
                        }
                      >
                        {KYC_DOCUMENT_TYPES.map((value) => (
                          <option key={value} value={value}>
                            {titleCaseEnum(value)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field span-2">
                      <label htmlFor="document-file">Choose file</label>
                      <Controller
                        name="contentBase64"
                        control={uploadForm.control}
                        render={({ field }) => (
                          <input
                            id="document-file"
                            type="file"
                            accept="application/pdf,image/jpeg,image/png"
                            onChange={(event) =>
                              pickFile(event.target.files?.[0], field.onChange)
                            }
                          />
                        )}
                      />
                      <span className="field-help">
                        {uploadForm.watch("fileName") ||
                          "PDF, JPEG or PNG under 1 MB."}
                      </span>
                    </div>
                  </div>
                  <div className="form-actions">
                    <button
                      type="submit"
                      className="btn btn-secondary"
                      disabled={
                        uploadForm.formState.isSubmitting ||
                        !uploadForm.watch("contentBase64")
                      }
                    >
                      {uploadForm.formState.isSubmitting ? (
                        <span className="spinner" aria-hidden="true" />
                      ) : null}
                      Upload document
                    </button>
                  </div>
                </form>
              </FormProvider>
            )}
            {uploaded.length ? (
              <ul className="link-list" style={{ marginTop: "16px" }}>
                {uploaded.map((document) => (
                  <li key={document.id}>
                    <span>
                      {titleCaseEnum(document.documentType)}
                      <span className="row-sub">{document.fileName}</span>
                    </span>
                    <span>{document.status}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {application ? (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title">Review history</h2>
              </div>
              <ul className="timeline">
                {application.history.map((entry, index) => (
                  <li key={`${entry.at}-${index}`}>
                    <time dateTime={entry.at}>{formatDate(entry.at)}</time>
                    <span>
                      {titleCaseEnum(entry.action)}:{" "}
                      {entry.from.replaceAll("_", " ")} to{" "}
                      {entry.to.replaceAll("_", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
