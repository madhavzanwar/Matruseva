import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { readAllPages } from "@/lib/paging";

/** Load the complete care and visit history in the order used by charts and reports. */
export async function readPatientHistory(supabase: SupabaseClient<Database>, patientId: string) {
  try {
    const [careEvents, visits] = await Promise.all([
      readAllPages((after, size) => {
        const query = supabase.from("care_event_status")
          .select("id, name, kind, due_from, due_to, completed_at, skipped_reason, status, dates_edited_at")
          .eq("patient_id", patientId).order("id").limit(size);
        return after === null ? query : query.gt("id", after);
      }, (row) => row.id),
      readAllPages((after, size) => {
        const query = supabase.from("visits").select("*")
          .eq("patient_id", patientId).order("id").limit(size);
        return after === null ? query : query.gt("id", after);
      }, (row) => row.id),
    ]);
    careEvents.sort((a, b) => (a.due_from ?? "").localeCompare(b.due_from ?? ""));
    visits.sort((a, b) => b.visit_date.localeCompare(a.visit_date) || b.created_at.localeCompare(a.created_at));
    return { data: { careEvents, visits }, error: null };
  } catch (error) {
    return { data: null, error };
  }
}
