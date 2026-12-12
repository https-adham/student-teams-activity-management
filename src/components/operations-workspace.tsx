"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Activity, Profile, UserRole } from "@/lib/types";

type Locale = "ar" | "en";
type Section = "profile" | "members" | "bookings" | "permits" | "reports";
type TeamOption = {
  id: string;
  name_ar: string;
  name_en: string;
  leader_id: string | null;
};
type ActivityOption = Pick<Activity, "id" | "title" | "team_id">;
type TeamMember = {
  id: string;
  team_id: string;
  full_name: string;
  student_id: string;
  email: string | null;
  phone: string | null;
  team_role: string;
  is_active: boolean;
};
type Room = {
  id: string;
  name_ar: string;
  name_en: string;
  location: string;
  capacity: number | null;
  is_active: boolean;
};
type Booking = {
  id: string;
  team_id: string;
  room_id: string;
  activity_id: string | null;
  requested_by: string;
  purpose: string;
  starts_at: string;
  ends_at: string;
  participants_count: number;
  status: RequestStatus;
  admin_comment: string;
};
type Permit = {
  id: string;
  team_id: string;
  activity_id: string | null;
  requested_by: string;
  permit_type: string;
  purpose: string;
  needed_by: string;
  attachment_path: string | null;
  status: RequestStatus;
  admin_comment: string;
};
type MonthlyReport = {
  id: string;
  team_id: string;
  report_month: string;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  status: RequestStatus;
  admin_comment: string;
};
type RequestStatus =
  | "pending"
  | "under_review"
  | "approved"
  | "rejected"
  | "requires_modification"
  | "cancelled";
type Notice = { kind: "success" | "error"; text: string } | null;

const copy = {
  ar: {
    profile: "الملف الشخصي",
    members: "أعضاء الفريق",
    bookings: "حجز القاعات",
    permits: "التصاريح",
    reports: "التقارير الشهرية",
    profileDescription: "راجع بيانات حسابك والفريق المرتبط به.",
    membersDescription: "سجّل أعضاء الفريق وتابع حالة عضويتهم.",
    bookingsDescription: "قدّم طلب حجز قاعة وتابع موافقة الإدارة.",
    permitsDescription: "قدّم طلب تصريح وارفق مستنداته وتابع حالته.",
    reportsDescription: "سلّم تقرير الفريق الشهري وتابع ملاحظات الإدارة.",
    fullName: "الاسم بالكامل",
    email: "البريد الإلكتروني",
    phone: "رقم الهاتف",
    role: "الصلاحية",
    team: "الفريق",
    save: "حفظ التغييرات",
    saving: "جارٍ الحفظ...",
    noTeam: "لم يتم ربط هذا الحساب بفريق بعد. ستتمكن من استخدام خدمات الفريق بعد اعتماد الإدارة.",
    memberName: "اسم العضو",
    studentId: "الرقم الجامعي",
    memberEmail: "البريد الإلكتروني",
    memberPhone: "رقم الهاتف",
    memberRole: "الدور داخل الفريق",
    addMember: "إضافة عضو",
    updateMember: "حفظ بيانات العضو",
    cancelEdit: "إلغاء التعديل",
    active: "نشط",
    inactive: "غير نشط",
    edit: "تعديل",
    toggleMember: "تغيير الحالة",
    noMembers: "لا يوجد أعضاء مسجلون لهذا الفريق بعد.",
    chooseTeam: "اختر الفريق",
    room: "القاعة",
    roomAr: "اسم القاعة بالعربية",
    roomEn: "اسم القاعة بالإنجليزية",
    location: "المبنى أو الموقع",
    capacity: "السعة القصوى",
    addRoom: "إضافة قاعة",
    roomList: "القاعات المتاحة",
    noRooms: "لم تُضف قاعات بعد. يمكن للإدارة إضافة القاعات من هذه الصفحة.",
    purpose: "الغرض من الطلب",
    start: "بداية الحجز",
    end: "نهاية الحجز",
    participants: "عدد الحضور المتوقع",
    relatedActivity: "النشاط المرتبط (اختياري)",
    noRelatedActivity: "بدون ربط بنشاط",
    submitBooking: "إرسال طلب الحجز",
    bookingList: "طلبات حجز القاعات",
    noBookings: "لا توجد طلبات حجز حتى الآن.",
    permitType: "نوع التصريح",
    neededBy: "مطلوب قبل تاريخ",
    attachment: "مستند داعم (اختياري)",
    submitPermit: "إرسال طلب التصريح",
    permitList: "طلبات التصاريح",
    noPermits: "لا توجد طلبات تصاريح حتى الآن.",
    reportMonth: "شهر التقرير",
    reportFile: "ملف التقرير (PDF أو Word أو Excel)",
    submitReport: "تسليم التقرير",
    reportList: "التقارير المسلّمة",
    noReports: "لا توجد تقارير مسلّمة حتى الآن.",
    adminComment: "ملاحظة الإدارة",
    commentPlaceholder: "اكتب ملاحظة للفريق...",
    review: "تحديث المراجعة",
    approve: "اعتماد",
    reject: "رفض",
    requestChanges: "طلب تعديل",
    openFile: "عرض الملف",
    status: "الحالة",
    submitted: "تاريخ الإرسال",
    requestReceived: "تم إرسال الطلب بنجاح.",
    saved: "تم حفظ التغييرات.",
    roomConflict: "القاعة محجوزة بالفعل في هذا الموعد. اختر موعدًا آخر.",
    roomCapacityExceeded: "عدد الحضور المتوقع أكبر من سعة القاعة.",
    reportExists: "تم تسليم تقرير لهذا الفريق وهذا الشهر بالفعل.",
    fileTooLarge: "حجم الملف يتجاوز الحد المسموح به.",
    fileTypeInvalid: "نوع الملف غير مسموح به.",
    requestFailed: "تعذر تنفيذ الطلب. تحقق من اتصالك وحاول مرة أخرى.",
    unauthorized: "ليس لديك صلاحية لتنفيذ هذا الإجراء.",
    statusPending: "بانتظار المراجعة",
    statusUnderReview: "قيد المراجعة",
    statusApproved: "معتمد",
    statusRejected: "مرفوض",
    statusChanges: "يتطلب تعديلاً",
    statusCancelled: "ملغي",
    teamLeader: "قائد فريق",
    admin: "إدارة الكلية",
    adminProfileInfo: "هذا حساب إداري يتيح لك متابعة أعمال فرق الكلية.",
    roomInactive: "إيقاف القاعة",
    roomActivate: "تفعيل القاعة",
    confirm: "تأكيد",
  },
  en: {
    profile: "My profile",
    members: "Team members",
    bookings: "Room bookings",
    permits: "Permits",
    reports: "Monthly reports",
    profileDescription: "Review your account and its assigned team.",
    membersDescription: "Register your team members and manage their status.",
    bookingsDescription: "Request a room and track the administration's decision.",
    permitsDescription: "Submit a permit request with supporting documents and track it.",
    reportsDescription: "Submit your team's monthly report and follow review notes.",
    fullName: "Full name",
    email: "Email address",
    phone: "Phone number",
    role: "Role",
    team: "Team",
    save: "Save changes",
    saving: "Saving...",
    noTeam: "This account is not assigned to a team yet. Team features will be available after faculty approval.",
    memberName: "Member name",
    studentId: "University ID",
    memberEmail: "Email address",
    memberPhone: "Phone number",
    memberRole: "Team role",
    addMember: "Add member",
    updateMember: "Save member",
    cancelEdit: "Cancel edit",
    active: "Active",
    inactive: "Inactive",
    edit: "Edit",
    toggleMember: "Change status",
    noMembers: "No members have been registered for this team yet.",
    chooseTeam: "Choose a team",
    room: "Room",
    roomAr: "Room name in Arabic",
    roomEn: "Room name in English",
    location: "Building or location",
    capacity: "Maximum capacity",
    addRoom: "Add room",
    roomList: "Available rooms",
    noRooms: "No rooms have been added. Faculty administrators can add rooms here.",
    purpose: "Request purpose",
    start: "Booking starts",
    end: "Booking ends",
    participants: "Expected attendance",
    relatedActivity: "Related activity (optional)",
    noRelatedActivity: "Not linked to an activity",
    submitBooking: "Submit booking request",
    bookingList: "Room booking requests",
    noBookings: "No room booking requests yet.",
    permitType: "Permit type",
    neededBy: "Needed by",
    attachment: "Supporting document (optional)",
    submitPermit: "Submit permit request",
    permitList: "Permit requests",
    noPermits: "No permit requests yet.",
    reportMonth: "Report month",
    reportFile: "Report file (PDF, Word, or Excel)",
    submitReport: "Submit report",
    reportList: "Submitted reports",
    noReports: "No reports submitted yet.",
    adminComment: "Administration note",
    commentPlaceholder: "Add a note for the team...",
    review: "Update review",
    approve: "Approve",
    reject: "Reject",
    requestChanges: "Request changes",
    openFile: "Open file",
    status: "Status",
    submitted: "Submitted",
    requestReceived: "Request submitted successfully.",
    saved: "Changes saved.",
    roomConflict: "This room is already requested for that time. Choose another time.",
    roomCapacityExceeded: "Expected attendance exceeds the room capacity.",
    reportExists: "A report has already been submitted for this team and month.",
    fileTooLarge: "The file exceeds the allowed size.",
    fileTypeInvalid: "This file type is not allowed.",
    requestFailed: "The request failed. Check your connection and try again.",
    unauthorized: "You are not allowed to perform this action.",
    statusPending: "Pending review",
    statusUnderReview: "Under review",
    statusApproved: "Approved",
    statusRejected: "Rejected",
    statusChanges: "Requires changes",
    statusCancelled: "Cancelled",
    teamLeader: "Team leader",
    admin: "Faculty administration",
    adminProfileInfo: "This administrative account provides access to faculty team workflows.",
    roomInactive: "Deactivate room",
    roomActivate: "Activate room",
    confirm: "Confirm",
  },
} as const;

function isAdmin(role: UserRole) {
  return role === "admin" || role === "super_admin";
}

function statusLabel(status: RequestStatus, locale: Locale) {
  const labels: Record<RequestStatus, { ar: string; en: string }> = {
    pending: { ar: copy.ar.statusPending, en: copy.en.statusPending },
    under_review: { ar: copy.ar.statusUnderReview, en: copy.en.statusUnderReview },
    approved: { ar: copy.ar.statusApproved, en: copy.en.statusApproved },
    rejected: { ar: copy.ar.statusRejected, en: copy.en.statusRejected },
    requires_modification: { ar: copy.ar.statusChanges, en: copy.en.statusChanges },
    cancelled: { ar: copy.ar.statusCancelled, en: copy.en.statusCancelled },
  };
  return labels[status][locale];
}

function TeamSelector({
  teams,
  value,
  onChange,
  locale,
}: {
  teams: TeamOption[];
  value: string;
  onChange: (value: string) => void;
  locale: Locale;
}) {
  const t = copy[locale];
  return (
    <label className="operations-team-select">
      {t.team}
      <select value={value} onChange={(event) => onChange(event.target.value)} required>
        <option value="">{t.chooseTeam}</option>
        {teams.map((team) => (
          <option value={team.id} key={team.id}>{locale === "ar" ? team.name_ar : team.name_en}</option>
        ))}
      </select>
    </label>
  );
}

function WorkspaceNotice({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return <p className={`inline-message ${notice.kind === "error" ? "error-message" : "success-message"}`} role={notice.kind === "error" ? "alert" : "status"}>{notice.text}</p>;
}

export default function OperationsWorkspace({
  section,
  supabase,
  locale,
  profile,
  teams,
  leaderTeamId,
  activities,
  onProfileUpdated,
}: {
  section: Section;
  supabase: SupabaseClient;
  locale: Locale;
  profile: Profile;
  teams: TeamOption[];
  leaderTeamId?: string;
  activities: ActivityOption[];
  onProfileUpdated: () => void;
}) {
  const t = copy[locale];
  const admin = isAdmin(profile.role);
  const [selectedTeamId, setSelectedTeamId] = useState(leaderTeamId ?? "");
  const teamId = admin ? selectedTeamId || teams[0]?.id || "" : leaderTeamId ?? "";
  const teamName = teams.find((team) => team.id === teamId);

  const title = t[section];
  const description = t[`${section}Description` as keyof typeof t];
  const teamSelect = admin && section === "members"
    ? <TeamSelector teams={teams} value={teamId} onChange={setSelectedTeamId} locale={locale} />
    : null;

  return (
    <section className="operations-workspace">
      <header className="operations-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        {teamSelect}
      </header>
      {section === "profile" && (
        <ProfilePanel
          supabase={supabase}
          locale={locale}
          profile={profile}
          team={teams.find((team) => team.leader_id === profile.id)}
          onProfileUpdated={onProfileUpdated}
        />
      )}
      {section === "members" && (
        <MembersPanel
          supabase={supabase}
          locale={locale}
          profile={profile}
          teams={teams}
          teamId={teamId}
          teamName={teamName ? (locale === "ar" ? teamName.name_ar : teamName.name_en) : ""}
          admin={admin}
        />
      )}
      {section === "bookings" && (
        <BookingsPanel
          supabase={supabase}
          locale={locale}
          profile={profile}
          teams={teams}
          activities={activities}
          teamId={teamId}
          admin={admin}
        />
      )}
      {section === "permits" && (
        <PermitsPanel
          supabase={supabase}
          locale={locale}
          profile={profile}
          teams={teams}
          activities={activities}
          teamId={teamId}
          admin={admin}
        />
      )}
      {section === "reports" && (
        <ReportsPanel
          supabase={supabase}
          locale={locale}
          profile={profile}
          teams={teams}
          teamId={teamId}
          admin={admin}
        />
      )}
    </section>
  );
}

function ProfilePanel({
  supabase,
  locale,
  profile,
  team,
  onProfileUpdated,
}: {
  supabase: SupabaseClient;
  locale: Locale;
  profile: Profile;
  team?: TeamOption;
  onProfileUpdated: () => void;
}) {
  const t = copy[locale];
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fullName.trim().length < 2) {
      setNotice({ kind: "error", text: locale === "ar" ? "اكتب الاسم بالكامل." : "Enter your full name." });
      return;
    }
    setBusy(true);
    setNotice(null);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim(), phone: phone.trim() || null })
      .eq("id", profile.id);
    if (error) setNotice({ kind: "error", text: error.message });
    else {
      setNotice({ kind: "success", text: t.saved });
      onProfileUpdated();
    }
    setBusy(false);
  }

  return (
    <div className="operations-panel-grid">
      <form className="panel operations-panel" onSubmit={saveProfile}>
        <h3>{t.profile}</h3>
        <div className="form-grid">
          <label>{t.fullName}<input required minLength={2} maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
          <label>{t.email}<input type="email" value={profile.email} readOnly /></label>
          <label>{t.phone}<input type="tel" maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
          <label>{t.role}<input value={profile.role === "team_leader" ? t.teamLeader : t.admin} readOnly /></label>
        </div>
        <WorkspaceNotice notice={notice} />
        <button className="button button-primary" disabled={busy}>{busy ? t.saving : t.save}</button>
      </form>
      <article className="panel operations-panel team-profile-card">
        <h3>{t.team}</h3>
        {team
          ? <><strong>{locale === "ar" ? team.name_ar : team.name_en}</strong><p>{locale === "ar" ? "هذا الفريق مرتبط بحسابك في قاعدة البيانات." : "This team is linked to your account in the database."}</p></>
          : <p>{profile.role === "team_leader" ? t.noTeam : t.adminProfileInfo}</p>}
      </article>
    </div>
  );
}

function MembersPanel({
  supabase,
  locale,
  profile,
  teams,
  teamId,
  teamName,
  admin,
}: {
  supabase: SupabaseClient;
  locale: Locale;
  profile: Profile;
  teams: TeamOption[];
  teamId: string;
  teamName: string;
  admin: boolean;
}) {
  const t = copy[locale];
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [teamRole, setTeamRole] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const loadMembers = useCallback(async () => {
    if (!teamId) {
      setMembers([]);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("team_members")
      .select("id,team_id,full_name,student_id,email,phone,team_role,is_active")
      .eq("team_id", teamId)
      .order("full_name");
    if (error) setNotice({ kind: "error", text: error.message });
    else setMembers((data ?? []) as TeamMember[]);
    setLoading(false);
  }, [supabase, teamId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadMembers(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadMembers]);

  function startEdit(member: TeamMember) {
    setEditing(member);
    setFullName(member.full_name);
    setStudentId(member.student_id);
    setEmail(member.email ?? "");
    setPhone(member.phone ?? "");
    setTeamRole(member.team_role);
    setNotice(null);
  }

  function clearForm() {
    setEditing(null);
    setFullName("");
    setStudentId("");
    setEmail("");
    setPhone("");
    setTeamRole("");
  }

  async function saveMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!teamId) return;
    setBusy(true);
    setNotice(null);
    const values = {
      full_name: fullName.trim(),
      student_id: studentId.trim(),
      email: email.trim().toLowerCase() || null,
      phone: phone.trim() || null,
      team_role: teamRole.trim(),
    };
    const result = editing
      ? await supabase.from("team_members").update(values).eq("id", editing.id).select("id,team_id,full_name,student_id,email,phone,team_role,is_active").single()
      : await supabase.from("team_members").insert({ ...values, team_id: teamId, created_by: profile.id }).select("id,team_id,full_name,student_id,email,phone,team_role,is_active").single();
    if (result.error) setNotice({ kind: "error", text: result.error.code === "23505" ? (locale === "ar" ? "هذا الرقم الجامعي مسجل بالفعل في الفريق." : "That university ID is already registered for this team.") : result.error.message });
    else {
      setMembers((current) => editing
        ? current.map((member) => member.id === editing.id ? result.data as TeamMember : member)
        : [...current, result.data as TeamMember].sort((a, b) => a.full_name.localeCompare(b.full_name)));
      clearForm();
      setNotice({ kind: "success", text: t.saved });
    }
    setBusy(false);
  }

  async function toggleActive(member: TeamMember) {
    setNotice(null);
    const { error } = await supabase.from("team_members").update({ is_active: !member.is_active }).eq("id", member.id);
    if (error) setNotice({ kind: "error", text: error.message });
    else setMembers((current) => current.map((item) => item.id === member.id ? { ...item, is_active: !item.is_active } : item));
  }

  return (
    <>
      {!teamId ? <div className="panel operations-panel"><p>{admin && teams.length === 0 ? t.noMembers : t.noTeam}</p></div> : <>
        <form className="panel operations-panel" onSubmit={saveMember}>
          <div className="panel-heading"><div><h3>{editing ? t.updateMember : t.addMember}</h3><p>{teamName}</p></div></div>
          <div className="form-grid">
            <label>{t.memberName}<input required minLength={2} maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
            <label>{t.studentId}<input required maxLength={40} value={studentId} onChange={(event) => setStudentId(event.target.value)} /></label>
            <label>{t.memberEmail}<input type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>{t.memberPhone}<input type="tel" maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
            <label className="field-span-2">{t.memberRole}<input maxLength={80} value={teamRole} onChange={(event) => setTeamRole(event.target.value)} /></label>
          </div>
          <WorkspaceNotice notice={notice} />
          <div className="operations-actions">
            <button className="button button-primary" disabled={busy}>{busy ? t.saving : editing ? t.updateMember : t.addMember}</button>
            {editing && <button className="button button-quiet" type="button" onClick={clearForm}>{t.cancelEdit}</button>}
          </div>
        </form>
        <section className="panel operations-panel">
          <div className="panel-heading"><div><h3>{t.members}</h3><p>{teamName}</p></div></div>
          {loading ? <p>{t.saving}</p> : members.length === 0
            ? <p className="operations-empty">{t.noMembers}</p>
            : <div className="table-scroll"><table className="data-table"><thead><tr>
              <th>{t.memberName}</th><th>{t.studentId}</th><th>{t.memberEmail}</th><th>{t.memberPhone}</th><th>{t.memberRole}</th><th>{t.status}</th><th />
            </tr></thead><tbody>{members.map((member) => <tr key={member.id}>
              <td>{member.full_name}</td><td>{member.student_id}</td><td>{member.email || "—"}</td><td>{member.phone || "—"}</td><td>{member.team_role || "—"}</td>
              <td><span className={`status-badge ${member.is_active ? "status-approved" : "status-rejected"}`}>{member.is_active ? t.active : t.inactive}</span></td>
              <td><div className="operations-actions"><button className="text-button" type="button" onClick={() => startEdit(member)}>{t.edit}</button><button className="text-button" type="button" onClick={() => void toggleActive(member)}>{t.toggleMember}</button></div></td>
            </tr>)}</tbody></table></div>}
        </section>
      </>}
    </>
  );
}

function BookingsPanel({
  supabase,
  locale,
  profile,
  teams,
  activities,
  teamId,
  admin,
}: {
  supabase: SupabaseClient;
  locale: Locale;
  profile: Profile;
  teams: TeamOption[];
  activities: ActivityOption[];
  teamId: string;
  admin: boolean;
}) {
  const t = copy[locale];
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [location, setLocation] = useState("");
  const [capacity, setCapacity] = useState("");
  const [roomId, setRoomId] = useState("");
  const [activityId, setActivityId] = useState("");
  const [purpose, setPurpose] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [participants, setParticipants] = useState("0");
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const teamActivities = useMemo(
    () => admin && teamId ? activities.filter((activity) => activity.team_id === teamId) : activities,
    [activities, admin, teamId],
  );

  const loadData = useCallback(async () => {
    if (!admin && !teamId) {
      setRooms([]);
      setBookings([]);
      return;
    }
    setLoading(true);
    const bookingsQuery = admin
      ? supabase.from("room_bookings").select("*").order("starts_at", { ascending: false }).limit(100)
      : supabase.from("room_bookings").select("*").eq("team_id", teamId).order("starts_at", { ascending: false }).limit(100);
    const roomsQuery = supabase
      .from("room_resources")
      .select("id,name_ar,name_en,location,capacity,is_active")
      .order("name_ar");
    const [bookingResult, roomResult] = await Promise.all([bookingsQuery, roomsQuery]);
    if (bookingResult.error) setNotice({ kind: "error", text: bookingResult.error.message });
    else setBookings((bookingResult.data ?? []) as Booking[]);
    if (roomResult.error) setNotice({ kind: "error", text: roomResult.error.message });
    else setRooms((roomResult.data ?? []) as Room[]);
    setLoading(false);
  }, [admin, supabase, teamId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadData(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  async function addRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    const { data, error } = await supabase.from("room_resources").insert({
      name_ar: nameAr.trim(),
      name_en: nameEn.trim(),
      location: location.trim(),
      capacity: capacity ? Number(capacity) : null,
    }).select("id,name_ar,name_en,location,capacity,is_active").single();
    if (error) setNotice({ kind: "error", text: error.message });
    else {
      setRooms((current) => [...current, data as Room].sort((a, b) => a.name_ar.localeCompare(b.name_ar)));
      setNameAr("");
      setNameEn("");
      setLocation("");
      setCapacity("");
      setNotice({ kind: "success", text: t.saved });
    }
    setBusy(false);
  }

  async function toggleRoom(room: Room) {
    const { data, error } = await supabase.from("room_resources").update({ is_active: !room.is_active }).eq("id", room.id)
      .select("id,name_ar,name_en,location,capacity,is_active").single();
    if (error) setNotice({ kind: "error", text: error.message });
    else setRooms((current) => current.map((item) => item.id === room.id ? data as Room : item));
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!teamId) {
      setNotice({ kind: "error", text: t.noTeam });
      return;
    }
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      setNotice({ kind: "error", text: locale === "ar" ? "حدد موعد نهاية بعد موعد البداية." : "Choose an end time after the start time." });
      return;
    }
    const selectedRoom = rooms.find((room) => room.id === roomId);
    if (selectedRoom?.capacity && Number(participants) > selectedRoom.capacity) {
      setNotice({ kind: "error", text: t.roomCapacityExceeded });
      return;
    }
    setBusy(true);
    setNotice(null);
    const { data, error } = await supabase.from("room_bookings").insert({
      team_id: teamId,
      room_id: roomId,
      activity_id: activityId || null,
      requested_by: profile.id,
      purpose: purpose.trim(),
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      participants_count: Number(participants),
    }).select("*").single();
    if (error) {
      setNotice({ kind: "error", text: error.code === "23P01" ? t.roomConflict : error.code === "23514" ? t.roomCapacityExceeded : error.message });
    } else {
      setBookings((current) => [data as Booking, ...current]);
      setPurpose("");
      setStartsAt("");
      setEndsAt("");
      setParticipants("0");
      setActivityId("");
      setNotice({ kind: "success", text: t.requestReceived });
    }
    setBusy(false);
  }

  async function reviewBooking(booking: Booking, status: RequestStatus) {
    const { data, error } = await supabase.from("room_bookings").update({
      status,
      admin_comment: comments[booking.id]?.trim() ?? "",
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
    }).eq("id", booking.id).select("*").single();
    if (error) setNotice({ kind: "error", text: error.code === "23P01" ? t.roomConflict : error.code === "23514" ? t.roomCapacityExceeded : error.message });
    else {
      setBookings((current) => current.map((item) => item.id === booking.id ? data as Booking : item));
      setNotice({ kind: "success", text: t.saved });
    }
  }

  const roomName = (id: string) => {
    const room = rooms.find((item) => item.id === id);
    return room ? (locale === "ar" ? room.name_ar : room.name_en) : "—";
  };
  const teamLabel = (id: string) => {
    const team = teams.find((item) => item.id === id);
    return team ? (locale === "ar" ? team.name_ar : team.name_en) : "—";
  };
  const activityLabel = (id: string | null) => activities.find((item) => item.id === id)?.title ?? "—";
  const formatDateTime = (value: string) => new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

  return (
    <>
      {admin && (
        <form className="panel operations-panel" onSubmit={addRoom}>
          <div className="panel-heading"><div><h3>{t.roomList}</h3><p>{locale === "ar" ? "أضف القاعات التي يمكن للفرق طلب حجزها." : "Add rooms that teams can request to book."}</p></div></div>
          <div className="form-grid">
            <label>{t.roomAr}<input required maxLength={100} value={nameAr} onChange={(event) => setNameAr(event.target.value)} /></label>
            <label>{t.roomEn}<input required maxLength={100} value={nameEn} onChange={(event) => setNameEn(event.target.value)} /></label>
            <label>{t.location}<input maxLength={120} value={location} onChange={(event) => setLocation(event.target.value)} /></label>
            <label>{t.capacity}<input type="number" min="1" value={capacity} onChange={(event) => setCapacity(event.target.value)} /></label>
          </div>
          <WorkspaceNotice notice={notice} />
          <button className="button button-primary" disabled={busy}>{busy ? t.saving : t.addRoom}</button>
          {rooms.length > 0 && <div className="operations-room-list">{rooms.map((room) => <div className="operations-room-item" key={room.id}>
            <div><strong>{locale === "ar" ? room.name_ar : room.name_en}</strong><span>{room.location || "—"}{room.capacity ? ` · ${room.capacity}` : ""}</span></div>
            <button type="button" className="text-button" onClick={() => void toggleRoom(room)}>{room.is_active ? t.roomInactive : t.roomActivate}</button>
          </div>)}</div>}
        </form>
      )}
      {!admin && !teamId ? <div className="panel operations-panel"><p>{t.noTeam}</p></div> : !admin && rooms.length === 0
        ? <div className="panel operations-panel"><p>{t.noRooms}</p></div>
        : !admin && (
          <form className="panel operations-panel" onSubmit={submitBooking}>
            <h3>{t.submitBooking}</h3>
            <div className="form-grid">
              <label>{t.room}<select required value={roomId} onChange={(event) => setRoomId(event.target.value)}><option value="">{t.room}</option>{rooms.filter((room) => room.is_active).map((room) => <option value={room.id} key={room.id}>{locale === "ar" ? room.name_ar : room.name_en}{room.location ? ` — ${room.location}` : ""}</option>)}</select></label>
              <label>{t.relatedActivity}<select value={activityId} onChange={(event) => setActivityId(event.target.value)}><option value="">{t.noRelatedActivity}</option>{teamActivities.map((activity) => <option value={activity.id} key={activity.id}>{activity.title}</option>)}</select></label>
              <label>{t.start}<input required type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label>
              <label>{t.end}<input required type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} /></label>
              <label>{t.participants}<input required type="number" min="0" value={participants} onChange={(event) => setParticipants(event.target.value)} /></label>
              <label className="field-span-2">{t.purpose}<textarea required maxLength={1000} rows={3} value={purpose} onChange={(event) => setPurpose(event.target.value)} /></label>
            </div>
            <WorkspaceNotice notice={notice} />
            <button className="button button-primary" disabled={busy || rooms.every((room) => !room.is_active)}>{busy ? t.saving : t.submitBooking}</button>
          </form>
        )}
      <section className="panel operations-panel">
        <div className="panel-heading"><div><h3>{t.bookingList}</h3><p>{admin ? t.admin : teamNameFor(teamId, teams, locale)}</p></div></div>
        {loading ? <p>{t.saving}</p> : bookings.length === 0 ? <p className="operations-empty">{t.noBookings}</p> : (
          <div className="operations-request-list">{bookings.map((booking) => (
            <article className="operations-request" key={booking.id}>
              <div className="operations-request-heading">
                <div><strong>{roomName(booking.room_id)}</strong><span>{formatDateTime(booking.starts_at)} — {formatDateTime(booking.ends_at)}</span></div>
                <span className={`status-badge status-${booking.status}`}>{statusLabel(booking.status, locale)}</span>
              </div>
              {admin && <p className="operations-request-team">{teamLabel(booking.team_id)}</p>}
              <p>{booking.purpose}</p>
              <div className="operations-request-meta">
                <span>{t.participants}: {booking.participants_count}</span>
                {booking.activity_id && <span>{t.relatedActivity}: {activityLabel(booking.activity_id)}</span>}
              </div>
              {booking.admin_comment && <p className="operations-admin-comment"><strong>{t.adminComment}:</strong> {booking.admin_comment}</p>}
              {admin && booking.status !== "cancelled" && <div className="operations-review">
                <input value={comments[booking.id] ?? booking.admin_comment} onChange={(event) => setComments((current) => ({ ...current, [booking.id]: event.target.value }))} placeholder={t.commentPlaceholder} />
                <button className="button button-primary" type="button" onClick={() => void reviewBooking(booking, "approved")}>{t.approve}</button>
                <button className="button button-quiet" type="button" onClick={() => void reviewBooking(booking, "under_review")}>{t.statusUnderReview}</button>
                <button className="button button-quiet" type="button" onClick={() => void reviewBooking(booking, "rejected")}>{t.reject}</button>
              </div>}
            </article>
          ))}</div>
        )}
      </section>
    </>
  );
}

function teamNameFor(teamId: string, teams: TeamOption[], locale: Locale) {
  const team = teams.find((item) => item.id === teamId);
  return team ? (locale === "ar" ? team.name_ar : team.name_en) : "—";
}

const permitMimeTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function usePrivateFileOpener(
  supabase: SupabaseClient,
  setNotice: (notice: Notice) => void,
  locale: Locale,
) {
  return async function openPrivateFile(bucket: string, path: string) {
    const popup = window.open("about:blank", "_blank");
    if (!popup) {
      setNotice({ kind: "error", text: locale === "ar" ? "اسمح بفتح النوافذ المنبثقة لعرض الملف." : "Allow pop-ups to open this file." });
      return;
    }
    popup.opener = null;
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 300);
    if (error) {
      popup.close();
      setNotice({ kind: "error", text: error.message });
    } else {
      popup.location.href = data.signedUrl;
    }
  };
}

function PermitsPanel({
  supabase,
  locale,
  profile,
  teams,
  activities,
  teamId,
  admin,
}: {
  supabase: SupabaseClient;
  locale: Locale;
  profile: Profile;
  teams: TeamOption[];
  activities: ActivityOption[];
  teamId: string;
  admin: boolean;
}) {
  const t = copy[locale];
  const [permits, setPermits] = useState<Permit[]>([]);
  const [permitType, setPermitType] = useState("");
  const [purpose, setPurpose] = useState("");
  const [neededBy, setNeededBy] = useState("");
  const [activityId, setActivityId] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const openPrivateFile = usePrivateFileOpener(supabase, setNotice, locale);

  const teamActivities = useMemo(
    () => admin && teamId ? activities.filter((activity) => activity.team_id === teamId) : activities,
    [activities, admin, teamId],
  );

  const loadPermits = useCallback(async () => {
    if (!admin && !teamId) {
      setPermits([]);
      return;
    }
    setLoading(true);
    const query = admin
      ? supabase.from("permit_requests").select("*").order("created_at", { ascending: false }).limit(100)
      : supabase.from("permit_requests").select("*").eq("team_id", teamId).order("created_at", { ascending: false }).limit(100);
    const { data, error } = await query;
    if (error) setNotice({ kind: "error", text: error.message });
    else setPermits((data ?? []) as Permit[]);
    setLoading(false);
  }, [admin, supabase, teamId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadPermits(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadPermits]);

  async function submitPermit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!teamId) {
      setNotice({ kind: "error", text: t.noTeam });
      return;
    }
    if (attachment && (attachment.size > 10 * 1024 * 1024 || !permitMimeTypes.has(attachment.type))) {
      setNotice({ kind: "error", text: attachment.size > 10 * 1024 * 1024 ? t.fileTooLarge : t.fileTypeInvalid });
      return;
    }

    setBusy(true);
    setNotice(null);
    let attachmentPath: string | null = null;
    if (attachment) {
      const safeName = attachment.name.replace(/[^A-Za-z0-9._-]/g, "_");
      attachmentPath = `${teamId}/${profile.id}/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("permit-documents").upload(attachmentPath, attachment, {
        contentType: attachment.type,
        upsert: false,
      });
      if (uploadError) {
        setNotice({ kind: "error", text: uploadError.message });
        setBusy(false);
        return;
      }
    }

    const { data, error } = await supabase.from("permit_requests").insert({
      team_id: teamId,
      activity_id: activityId || null,
      requested_by: profile.id,
      permit_type: permitType.trim(),
      purpose: purpose.trim(),
      needed_by: neededBy,
      attachment_path: attachmentPath,
    }).select("*").single();
    if (error) {
      if (attachmentPath) {
        const { error: cleanupError } = await supabase.storage.from("permit-documents").remove([attachmentPath]);
        setNotice({ kind: "error", text: cleanupError ? `${error.message} ${cleanupError.message}` : error.message });
      } else {
        setNotice({ kind: "error", text: error.message });
      }
    } else {
      setPermits((current) => [data as Permit, ...current]);
      setPermitType("");
      setPurpose("");
      setNeededBy("");
      setActivityId("");
      setAttachment(null);
      setNotice({ kind: "success", text: t.requestReceived });
    }
    setBusy(false);
  }

  async function reviewPermit(permit: Permit, status: RequestStatus) {
    const { data, error } = await supabase.from("permit_requests").update({
      status,
      admin_comment: comments[permit.id]?.trim() ?? "",
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
    }).eq("id", permit.id).select("*").single();
    if (error) setNotice({ kind: "error", text: error.message });
    else {
      setPermits((current) => current.map((item) => item.id === permit.id ? data as Permit : item));
      setNotice({ kind: "success", text: t.saved });
    }
  }

  const teamLabel = (id: string) => {
    const team = teams.find((item) => item.id === id);
    return team ? (locale === "ar" ? team.name_ar : team.name_en) : "—";
  };
  const activityLabel = (id: string | null) => activities.find((item) => item.id === id)?.title ?? "—";

  return (
    <>
      {!admin && !teamId ? <div className="panel operations-panel"><p>{t.noTeam}</p></div> : !admin && (
        <form className="panel operations-panel" onSubmit={submitPermit}>
          <h3>{t.submitPermit}</h3>
          <div className="form-grid">
            <label>{t.permitType}<input required maxLength={120} value={permitType} onChange={(event) => setPermitType(event.target.value)} /></label>
            <label>{t.neededBy}<input required type="date" value={neededBy} onChange={(event) => setNeededBy(event.target.value)} /></label>
            <label>{t.relatedActivity}<select value={activityId} onChange={(event) => setActivityId(event.target.value)}><option value="">{t.noRelatedActivity}</option>{teamActivities.map((activity) => <option value={activity.id} key={activity.id}>{activity.title}</option>)}</select></label>
            <label>{t.attachment}<input key={attachment?.name ?? "empty"} type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => setAttachment(event.target.files?.[0] ?? null)} /></label>
            <label className="field-span-2">{t.purpose}<textarea required maxLength={2000} rows={3} value={purpose} onChange={(event) => setPurpose(event.target.value)} /></label>
          </div>
          <WorkspaceNotice notice={notice} />
          <button className="button button-primary" disabled={busy}>{busy ? t.saving : t.submitPermit}</button>
        </form>
      )}
      <section className="panel operations-panel">
        <div className="panel-heading"><div><h3>{t.permitList}</h3><p>{admin ? t.admin : teamNameFor(teamId, teams, locale)}</p></div></div>
        <WorkspaceNotice notice={notice} />
        {loading ? <p>{t.saving}</p> : permits.length === 0 ? <p className="operations-empty">{t.noPermits}</p> : (
          <div className="operations-request-list">{permits.map((permit) => (
            <article className="operations-request" key={permit.id}>
              <div className="operations-request-heading">
                <div><strong>{permit.permit_type}</strong><span>{new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium" }).format(new Date(`${permit.needed_by}T00:00:00`))}</span></div>
                <span className={`status-badge status-${permit.status}`}>{statusLabel(permit.status, locale)}</span>
              </div>
              {admin && <p className="operations-request-team">{teamLabel(permit.team_id)}</p>}
              <p>{permit.purpose}</p>
              {permit.activity_id && <div className="operations-request-meta"><span>{t.relatedActivity}: {activityLabel(permit.activity_id)}</span></div>}
              {permit.attachment_path && <button className="text-button" type="button" onClick={() => {
                if (permit.attachment_path) void openPrivateFile("permit-documents", permit.attachment_path);
              }}>{t.openFile}</button>}
              {permit.admin_comment && <p className="operations-admin-comment"><strong>{t.adminComment}:</strong> {permit.admin_comment}</p>}
              {admin && permit.status !== "cancelled" && <div className="operations-review">
                <input value={comments[permit.id] ?? permit.admin_comment} onChange={(event) => setComments((current) => ({ ...current, [permit.id]: event.target.value }))} placeholder={t.commentPlaceholder} />
                <button className="button button-primary" type="button" onClick={() => void reviewPermit(permit, "approved")}>{t.approve}</button>
                <button className="button button-quiet" type="button" onClick={() => void reviewPermit(permit, "under_review")}>{t.statusUnderReview}</button>
                <button className="button button-quiet" type="button" onClick={() => void reviewPermit(permit, "rejected")}>{t.reject}</button>
              </div>}
            </article>
          ))}</div>
        )}
      </section>
    </>
  );
}

const reportMimeByExtension: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

function ReportsPanel({
  supabase,
  locale,
  profile,
  teams,
  teamId,
  admin,
}: {
  supabase: SupabaseClient;
  locale: Locale;
  profile: Profile;
  teams: TeamOption[];
  teamId: string;
  admin: boolean;
}) {
  const t = copy[locale];
  const [reports, setReports] = useState<MonthlyReport[]>([]);
  const [reportMonth, setReportMonth] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const openPrivateFile = usePrivateFileOpener(supabase, setNotice, locale);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      setReportMonth(month);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const loadReports = useCallback(async () => {
    if (!admin && !teamId) {
      setReports([]);
      return;
    }
    setLoading(true);
    const query = admin
      ? supabase.from("monthly_report_submissions").select("*").order("report_month", { ascending: false }).limit(200)
      : supabase.from("monthly_report_submissions").select("*").eq("team_id", teamId).order("report_month", { ascending: false }).limit(36);
    const { data, error } = await query;
    if (error) setNotice({ kind: "error", text: error.message });
    else setReports((data ?? []) as MonthlyReport[]);
    setLoading(false);
  }, [admin, supabase, teamId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadReports(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadReports]);

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!teamId || !file || !reportMonth) return;
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const fileType = file.type || reportMimeByExtension[extension] || "";
    if (file.size < 1 || file.size > 25 * 1024 * 1024) {
      setNotice({ kind: "error", text: t.fileTooLarge });
      return;
    }
    if (!Object.values(reportMimeByExtension).includes(fileType)) {
      setNotice({ kind: "error", text: t.fileTypeInvalid });
      return;
    }

    const monthStart = `${reportMonth}-01`;
    const previous = reports.find((report) => report.team_id === teamId && report.report_month === monthStart);
    if (previous && previous.status !== "requires_modification") {
      setNotice({ kind: "error", text: t.reportExists });
      return;
    }

    setBusy(true);
    setNotice(null);
    const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_");
    const filePath = `${teamId}/${profile.id}/${crypto.randomUUID()}-${safeName}`;
    const { error: uploadError } = await supabase.storage.from("monthly-submissions").upload(filePath, file, {
      contentType: fileType,
      upsert: false,
    });
    if (uploadError) {
      setNotice({ kind: "error", text: uploadError.message });
      setBusy(false);
      return;
    }

    const { data, error } = await supabase.from("monthly_report_submissions").upsert({
      team_id: teamId,
      report_month: monthStart,
      file_name: file.name,
      file_path: filePath,
      file_type: fileType,
      file_size: file.size,
      submitted_by: profile.id,
      status: "pending",
      admin_comment: "",
      reviewed_by: null,
      reviewed_at: null,
      submitted_at: new Date().toISOString(),
    }, { onConflict: "team_id,report_month" }).select("*").single();

    if (error) {
      const { error: cleanupError } = await supabase.storage.from("monthly-submissions").remove([filePath]);
      const errorText = error.code === "23505" ? t.reportExists : error.message;
      setNotice({ kind: "error", text: cleanupError ? `${errorText} ${cleanupError.message}` : errorText });
    } else {
      setReports((current) => previous
        ? current.map((report) => report.id === previous.id ? data as MonthlyReport : report)
        : [data as MonthlyReport, ...current]);
      setFile(null);
      if (previous && previous.file_path !== filePath) {
        const { error: cleanupError } = await supabase.storage.from("monthly-submissions").remove([previous.file_path]);
        if (cleanupError) setNotice({ kind: "error", text: cleanupError.message });
        else setNotice({ kind: "success", text: t.requestReceived });
      } else {
        setNotice({ kind: "success", text: t.requestReceived });
      }
    }
    setBusy(false);
  }

  async function reviewReport(report: MonthlyReport, status: RequestStatus) {
    const { data, error } = await supabase.from("monthly_report_submissions").update({
      status,
      admin_comment: comments[report.id]?.trim() ?? "",
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
    }).eq("id", report.id).select("*").single();
    if (error) setNotice({ kind: "error", text: error.message });
    else {
      setReports((current) => current.map((item) => item.id === report.id ? data as MonthlyReport : item));
      setNotice({ kind: "success", text: t.saved });
    }
  }

  const formatMonth = (value: string) => new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { month: "long", year: "numeric" }).format(new Date(`${value.slice(0, 7)}-01T00:00:00`));

  return (
    <>
      {!admin && !teamId ? <div className="panel operations-panel"><p>{t.noTeam}</p></div> : !admin && (
        <form className="panel operations-panel" onSubmit={submitReport}>
          <h3>{t.submitReport}</h3>
          <div className="form-grid">
            <label>{t.reportMonth}<input required type="month" value={reportMonth} onChange={(event) => setReportMonth(event.target.value)} /></label>
            <label>{t.reportFile}<input key={file?.name ?? "empty"} required type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>
          </div>
          <WorkspaceNotice notice={notice} />
          <button className="button button-primary" disabled={busy || !file || !reportMonth}>{busy ? t.saving : t.submitReport}</button>
        </form>
      )}
      <section className="panel operations-panel">
        <div className="panel-heading"><div><h3>{t.reportList}</h3><p>{admin ? t.admin : teamNameFor(teamId, teams, locale)}</p></div></div>
        <WorkspaceNotice notice={notice} />
        {loading ? <p>{t.saving}</p> : reports.length === 0 ? <p className="operations-empty">{t.noReports}</p> : (
          <div className="operations-request-list">{reports.map((report) => (
            <article className="operations-request" key={report.id}>
              <div className="operations-request-heading">
                <div><strong>{formatMonth(report.report_month)}</strong><span>{report.file_name} · {(report.file_size / (1024 * 1024)).toFixed(1)} MB</span></div>
                <span className={`status-badge status-${report.status}`}>{statusLabel(report.status, locale)}</span>
              </div>
              {admin && <p className="operations-request-team">{teamNameFor(report.team_id, teams, locale)}</p>}
              <button className="text-button" type="button" onClick={() => void openPrivateFile("monthly-submissions", report.file_path)}>{t.openFile}</button>
              {report.admin_comment && <p className="operations-admin-comment"><strong>{t.adminComment}:</strong> {report.admin_comment}</p>}
              {admin && <div className="operations-review">
                <input value={comments[report.id] ?? report.admin_comment} onChange={(event) => setComments((current) => ({ ...current, [report.id]: event.target.value }))} placeholder={t.commentPlaceholder} />
                <button className="button button-primary" type="button" onClick={() => void reviewReport(report, "approved")}>{t.approve}</button>
                <button className="button button-quiet" type="button" onClick={() => void reviewReport(report, "requires_modification")}>{t.requestChanges}</button>
                <button className="button button-quiet" type="button" onClick={() => void reviewReport(report, "rejected")}>{t.reject}</button>
              </div>}
            </article>
          ))}</div>
        )}
      </section>
    </>
  );
}
