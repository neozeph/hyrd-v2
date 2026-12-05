import { useEffect, useState, type RefObject } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ApiError } from "../../lib/api-error";
import { listApplicationsRequest } from "../../lib/application-api";
import { applicationQueryKeys } from "../../lib/application-queries";
import { localCalendarDate } from "../../lib/follow-up-dates";

type Props = { onOpen: (id: string) => void; onExpiredSession: () => void; focusRef?: RefObject<HTMLElement | null> };

export function FollowUps(props: Props) {
  const [today, setToday] = useState(localCalendarDate);
  useEffect(() => {
    const refreshDate = () => { setToday(localCalendarDate()); };
    const timer = window.setInterval(refreshDate, 30_000);
    window.addEventListener("focus", refreshDate);
    document.addEventListener("visibilitychange", refreshDate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshDate);
      document.removeEventListener("visibilitychange", refreshDate);
    };
  }, []);
  return <FollowUpQueue key={today} today={today} {...props} />;
}

function FollowUpQueue({ today, onOpen, onExpiredSession, focusRef }: Props & { today: string }) {
  const [page, setPage] = useState(1);
  const params = { followUp: "due" as const, today, sortBy: "followUpDate" as const, sortOrder: "asc" as const, limit: 5, page };
  const query = useQuery({
    queryKey: applicationQueryKeys.list(params),
    queryFn: ({ signal }) => listApplicationsRequest(params, signal),
    placeholderData: keepPreviousData,
  });
  const totalPages = query.data?.pagination.totalPages;
  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401) onExpiredSession();
  }, [query.error, onExpiredSession]);
  if (!query.isPlaceholderData && totalPages !== undefined && page > Math.max(1, totalPages)) {
    setPage(Math.max(1, totalPages));
  }

  return (
    <section ref={focusRef} tabIndex={-1} aria-label="Follow-ups" aria-busy={query.isFetching} className="border border-hyrd-border bg-white p-4 focus:outline-none focus:ring-2 focus:ring-hyrd-gold sm:p-5">
      <h2 className="font-serif text-2xl font-semibold text-hyrd-navy">Due today and overdue</h2>
      <p className="mt-2 text-sm text-hyrd-muted">Using your device date: {today}. All application statuses are included until you reschedule or clear the follow-up.</p>
      {query.isPending ? <p role="status" className="mt-4 text-sm text-hyrd-muted">Loading follow-ups...</p> : null}
      {query.error !== null ? <div className="mt-4">
        <p role="alert" className="text-sm text-rose-700">Follow-ups could not load. {query.error.message}</p>
        <button type="button" onClick={() => { void query.refetch(); }} className="mt-3 border border-hyrd-border px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-hyrd-gold">Retry follow-ups</button>
      </div> : null}
      {query.error === null && query.data !== undefined ? <>
        {query.data.pagination.total === 0 ? <p className="mt-4 text-sm text-hyrd-muted">No follow-ups due.</p> : <>
          <p className="mt-3 text-sm text-hyrd-muted">{query.data.pagination.total} due follow-ups</p>
          <ul className="mt-3 divide-y divide-hyrd-border">
            {query.data.data.map((application) => <li key={application.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 break-words">
                <h3 className="font-semibold text-hyrd-navy">{application.company} · {application.position}</h3>
                <p className="mt-1 text-sm text-hyrd-text">{application.nextAction ?? "Follow up on this application"}</p>
                <p className="mt-1 text-xs font-semibold text-hyrd-muted"><span>{application.followUpDate === today ? "Due today" : "Overdue"}</span> · {application.followUpDate}</p>
              </div>
              <button type="button" disabled={query.isPlaceholderData} aria-label={`Manage follow-up for ${application.company}`} onClick={() => { onOpen(application.id); }}
                className="border border-hyrd-border px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-hyrd-gold">Manage follow-up</button>
            </li>)}
          </ul>
        </>}
        {(query.data.pagination.totalPages > 1 || page > 1) ? <nav aria-label="Follow-up pages" className="mt-4 flex items-center gap-3 text-sm">
          <button type="button" disabled={page <= 1 || query.isFetching} onClick={() => { setPage((current) => current - 1); }} className="border border-hyrd-border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-hyrd-gold disabled:opacity-50">Previous</button>
          <span>Page {page} of {Math.max(1, query.data.pagination.totalPages)}</span>
          <button type="button" disabled={page >= query.data.pagination.totalPages || query.isFetching} onClick={() => { setPage((current) => current + 1); }} className="border border-hyrd-border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-hyrd-gold disabled:opacity-50">Next</button>
        </nav> : null}
      </> : null}
    </section>
  );
}
