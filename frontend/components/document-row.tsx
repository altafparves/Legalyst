import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";

export type DocumentRowState = "siap" | "dibuat" | "gagal";
export type DownloadState = "idle" | "loading" | "done" | "error";

const DOWNLOAD_LABEL: Record<DownloadState, string> = {
  idle: "Unduh PDF",
  loading: "Menyiapkan PDF",
  done: "Unduh lagi",
  error: "Coba unduh lagi",
};

/** One document in the list. States follow Figma "Document Row": Siap, Sedang dibuat, Gagal dibuat. */
export function DocumentRow({
  title,
  meta,
  state,
  downloadState,
  onDownload,
  onRetry,
}: {
  title: string;
  meta: string;
  state: DocumentRowState;
  downloadState: DownloadState;
  onDownload: () => void;
  onRetry: () => void;
}) {
  return (
    <li className="space-y-md py-lg lg:flex lg:flex-col lg:justify-between lg:rounded-lg lg:border lg:border-border-subtle lg:bg-bg-surface lg:p-xl">
      <div className="flex items-start gap-md">
        <Icon name="description" className="text-text-brand" />
        <div className="min-w-0 space-y-2xs">
          <h3 className="text-subtitle-1">{title}</h3>
          <p className="text-body-2 text-text-secondary">{meta}</p>
        </div>
      </div>

      {state === "siap" && (
        <div className="space-y-sm">
          <Button
            type="button"
            onClick={onDownload}
            disabled={downloadState === "loading"}
            aria-busy={downloadState === "loading"}
            aria-label={`${DOWNLOAD_LABEL[downloadState]}: ${title}`}
            className="rounded-pill"
          >
            {DOWNLOAD_LABEL[downloadState]}
            <Icon
              name={downloadState === "loading" ? "progress_activity" : downloadState === "done" ? "check" : "download"}
              className={downloadState === "loading" ? "animate-spin text-[20px]" : "text-[20px]"}
            />
          </Button>
          {downloadState === "error" && (
            <p role="alert" className="text-body-2 text-text-danger">
              Gagal mengunduh. Coba lagi sebentar lagi.
            </p>
          )}
        </div>
      )}

      {state === "dibuat" && (
        <Chip tone="neutral" icon="progress_activity" className="normal-case [&>span:first-child]:animate-spin">
          Sedang dibuat
        </Chip>
      )}

      {state === "gagal" && (
        <div className="flex flex-wrap items-center gap-sm">
          <Chip tone="danger" icon="error" className="normal-case">
            Gagal dibuat
          </Chip>
          <Button
            type="button"
            onClick={onRetry}
            aria-label={`Coba lagi: ${title}`}
            className="rounded-pill bg-bg-danger text-text-on-danger hover:bg-bg-danger/90"
          >
            Coba lagi
            <Icon name="refresh" className="text-[20px]" />
          </Button>
        </div>
      )}
    </li>
  );
}
