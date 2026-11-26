import { useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Field } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useFeedback } from "@/contexts/FeedbackContext";
import { adminApi } from "@/services/admin.api";
import { objectId } from "@/schemas/common";
import { toClientError } from "@/lib/errors";

const schema = z.object({ userId: objectId });
type Values = z.infer<typeof schema>;

export function AdminUsersPage() {
  const { success, failure } = useFeedback();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitted = useRef<Values | null>(null);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { userId: "" },
  });

  async function deactivate() {
    if (!submitted.current) return;
    setBusy(true);
    try {
      await adminApi.deactivateUser(submitted.current.userId);
      success("User deactivated.");
      setConfirming(false);
      form.reset({ userId: "" });
    } catch (cause) {
      failure(toClientError(cause).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">User management</h1>
          <p className="page-sub">
            Deactivate a user by id. This revokes their sessions and socket
            connections.
          </p>
        </div>
      </div>

      <div className="notice notice-warning">
        Deactivation is irreversible from this screen. Confirm the id carefully.
      </div>

      <FormProvider {...form}>
        <form
          onSubmit={form.handleSubmit((values) => {
            submitted.current = values;
            setConfirming(true);
          })}
          noValidate
          style={{ maxWidth: "620px", marginTop: "24px" }}
        >
          <div className="form-grid">
            <Field<Values>
              name="userId"
              label="User id"
              className="span-2"
              required
              help="24-character user id from an audit entry or support request."
            />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-danger">
              Deactivate user
            </button>
          </div>
        </form>
      </FormProvider>

      <ConfirmDialog
        open={confirming}
        title="Deactivate this user?"
        description="All of the user's refresh sessions are revoked and their active sockets are disconnected."
        confirmLabel="Deactivate user"
        busy={busy}
        requireText="DEACTIVATE"
        onConfirm={() => void deactivate()}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
