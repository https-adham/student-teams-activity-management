"use client";

import Image from "next/image";
import {
  Activity as ActivityIcon,
  ArrowDownLeft,
  ArrowUpLeft,
  Bell,
  Building2,
  CalendarDays,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Clock3,
  FileBarChart,
  Filter,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  UserRoundPlus,
  UserRound,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  Activity,
  ActivityFormValues,
  ActivityStatus,
  Profile,
  UserRole,
  ActivityAttachment,
  ActivityReviewEntry,
} from "@/lib/types";
import { activitySchema } from "@/lib/validation";
import OperationsWorkspace from "@/components/operations-workspace";

type View = "overview" | "activities" | "teams" | "calendar" | "reports" | "profile" | "members" | "bookings" | "permits";
type Locale = "ar" | "en";
type Category = { id: string; name_ar: string; name_en: string };
type Team = {
  id: string;
  name_ar: string;
  name_en: string;
  is_active: boolean;
  leader_id: string | null;
};
type TeamLeaderChoice = Pick<Profile, "id" | "full_name" | "email" | "is_active">;
type Notice = { kind: "success" | "error"; text: string } | null;
type Notification = {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
};
type ActivityComment = {
  id: string;
  comment: string;
  user_id: string;
  is_administrative: boolean;
  created_at: string;
};

const palette = ["#173d8d", "#e88421", "#2a9d8f", "#d95757", "#7c66c4", "#9aa7bf"];
const statuses: ActivityStatus[] = [
  "pending_review",
  "under_review",
  "approved",
  "requires_modification",
  "rejected",
];
const uploadLimit = 10 * 1024 * 1024;
const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

const copy = {
  ar: {
    overview: "نظرة عامة",
    activities: "الأنشطة",
    teams: "الفرق الطلابية",
    profile: "الملف الشخصي",
    members: "أعضاء الفريق",
    bookings: "حجز القاعات",
    permits: "التصاريح",
    calendar: "التقويم",
    reports: "التقارير",
    greeting: "مرحباً بك",
    dashboard: "لوحة متابعة الأنشطة الطلابية",
    overviewText: "نظرة شاملة على أداء الفرق والأنشطة في الكلية.",
    totalTeams: "الفرق الطلابية",
    activeTeams: "الفرق النشطة",
    submitted: "الأنشطة المسجلة",
    approved: "الأنشطة المعتمدة",
    pending: "قيد المراجعة",
    participants: "إجمالي المشاركين",
    monthActivities: "أنشطة هذا الشهر",
    latest: "أحدث الأنشطة",
    trend: "حركة الأنشطة",
    statusBreakdown: "حالة المراجعة",
    newActivity: "إضافة نشاط",
    allActivities: "عرض كل الأنشطة",
    team: "الفريق",
    category: "التصنيف",
    activity: "النشاط",
    date: "التاريخ",
    status: "الحالة",
    participantsLabel: "المشاركون",
    actions: "الإجراءات",
    search: "ابحث عن نشاط أو فريق...",
    filter: "كل الحالات",
    empty: "لا توجد أنشطة مسجلة بعد",
    emptyHint: "ستظهر هنا الأنشطة بعد ربط قاعدة بيانات الكلية.",
    setupTitle: "اربط المنصة ببيانات الكلية",
    setupText: "أضف مفاتيح Supabase في ملف .env.local لتفعيل تسجيل الدخول والبيانات الحية.",
    configRequired: "يلزم إعداد Supabase",
    loginTitle: "تسجيل الدخول إلى المنصة",
    signUpTitle: "إنشاء حساب قائد فريق",
    signUpDescription: "قدّم طلب حساب جديد لمتابعة أنشطة فريقك.",
    signUp: "إنشاء الحساب",
    createAccount: "ليس لديك حساب؟ إنشاء حساب قائد فريق",
    backToSignIn: "لديك حساب بالفعل؟ تسجيل الدخول",
    fullName: "الاسم بالكامل",
    email: "البريد الإلكتروني",
    phoneOptional: "رقم الهاتف (اختياري)",
    password: "كلمة المرور",
    confirmPassword: "تأكيد كلمة المرور",
    passwordLength: "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.",
    passwordMismatch: "كلمتا المرور غير متطابقتين.",
    fullNameRequired: "اكتب اسمك بالكامل.",
    signUpFailed: "تعذّر إنشاء الحساب. راجع البيانات وحاول مرة أخرى.",
    signUpPending: "تم استلام طلبك. تحقق من بريدك لتأكيد الحساب، وستفعّل الإدارة حسابك بعد ربطه بفريق.",
    signUpSecurityNote: "يُنشأ الحساب كقائد فريق فقط. لا يمكن اختيار دور إداري، ويلزم اعتماد الإدارة وربط الحساب بفريق.",
    signIn: "تسجيل الدخول",
    resetPassword: "نسيت كلمة المرور؟",
    signOut: "تسجيل الخروج",
    pendingApprovalTitle: "حسابك بانتظار اعتماد الإدارة",
    pendingApprovalDescription: "سيصبح بإمكانك استخدام المنصة بعد تأكيد بريدك وربط حسابك بفريق من إدارة الكلية.",
    loading: "جارٍ تحميل البيانات...",
    requestFailed: "تعذّر تحميل البيانات. تحقق من اتصال Supabase وسياسات RLS.",
    addActivity: "تسجيل نشاط جديد",
    save: "حفظ وإرسال للمراجعة",
    cancel: "إلغاء",
    title: "عنوان النشاط",
    description: "وصف النشاط",
    objectives: "الأهداف",
    activityDate: "تاريخ النشاط",
    location: "المكان",
    startTime: "وقت البداية",
    endTime: "وقت النهاية",
    target: "الفئة المستهدفة",
    organizers: "المنظمون",
    outcomes: "النتائج",
    achievements: "الإنجازات",
    challenges: "التحديات",
    recommendations: "التوصيات",
    notes: "ملاحظات إضافية",
    attachments: "صور ومستندات داعمة",
    attachmentHint: "الصور وPDF وWord وExcel — حتى 10 MB لكل ملف",
    createSuccess: "تم إرسال النشاط بنجاح للمراجعة.",
    unauthorizedProfile: "هذا الحساب غير مفعّل أو لم يُسند إليه دور بعد.",
    adminAction: "تحديث حالة النشاط",
    noTeams: "لا توجد فرق متاحة للعرض.",
    teamsDescription: "قائمة الفرق المسجلة وحالة حساباتها.",
    monthlyReport: "التقارير الشهرية والسنوية",
    reportsDescription: "تُعرض التقارير المؤرشفة هنا بعد إعداد خدمة التقارير.",
    calendarDescription: "الأنشطة المسجلة مرتبة حسب تاريخ التنفيذ.",
    chooseCategory: "اختر تصنيفاً",
    noNotifications: "لا توجد إشعارات جديدة",
    markRead: "تحديد الكل كمقروء",
    connectionError: "تعذّر الاتصال",
  },
  en: {
    overview: "Overview",
    activities: "Activities",
    teams: "Student teams",
    profile: "My profile",
    members: "Team members",
    bookings: "Room bookings",
    permits: "Permits",
    calendar: "Calendar",
    reports: "Reports",
    greeting: "Welcome",
    dashboard: "Student activities dashboard",
    overviewText: "A clear overview of faculty team activity and performance.",
    totalTeams: "Student teams",
    activeTeams: "Active teams",
    submitted: "Activities submitted",
    approved: "Approved activities",
    pending: "Pending review",
    participants: "Total participants",
    monthActivities: "Activities this month",
    latest: "Recent activities",
    trend: "Activity trend",
    statusBreakdown: "Review status",
    newActivity: "Add activity",
    allActivities: "View all activities",
    team: "Team",
    category: "Category",
    activity: "Activity",
    date: "Date",
    status: "Status",
    participantsLabel: "Participants",
    actions: "Actions",
    search: "Search activities or teams...",
    filter: "All statuses",
    empty: "No activities yet",
    emptyHint: "Activities will appear here when the faculty database is connected.",
    setupTitle: "Connect the faculty workspace",
    setupText: "Add your Supabase keys to .env.local to enable sign-in and live data.",
    configRequired: "Supabase setup required",
    loginTitle: "Sign in to your workspace",
    signUpTitle: "Create a team leader account",
    signUpDescription: "Request an account to manage your team's activities.",
    signUp: "Create account",
    createAccount: "New here? Request a team leader account",
    backToSignIn: "Already have an account? Sign in",
    fullName: "Full name",
    email: "Email address",
    phoneOptional: "Phone number (optional)",
    password: "Password",
    confirmPassword: "Confirm password",
    passwordLength: "Password must be at least 8 characters.",
    passwordMismatch: "Passwords do not match.",
    fullNameRequired: "Enter your full name.",
    signUpFailed: "Could not create the account. Check your details and try again.",
    signUpPending: "Your request was received. Confirm your email; the administration will activate your account after assigning it to a team.",
    signUpSecurityNote: "Sign-up creates a team leader only. Administrative roles cannot be selected, and faculty approval and team assignment are required.",
    signIn: "Sign in",
    resetPassword: "Forgot password?",
    signOut: "Sign out",
    pendingApprovalTitle: "Your account is awaiting faculty approval",
    pendingApprovalDescription: "You can use the platform after confirming your email and having the faculty administration assign your account to a team.",
    loading: "Loading data...",
    requestFailed: "Could not load data. Check your Supabase connection and RLS policies.",
    addActivity: "Submit a new activity",
    save: "Save and submit for review",
    cancel: "Cancel",
    title: "Activity title",
    description: "Activity description",
    objectives: "Objectives",
    activityDate: "Activity date",
    location: "Location",
    startTime: "Start time",
    endTime: "End time",
    target: "Target audience",
    organizers: "Organizers",
    outcomes: "Outcomes",
    achievements: "Achievements",
    challenges: "Challenges",
    recommendations: "Recommendations",
    notes: "Additional notes",
    attachments: "Supporting images and documents",
    attachmentHint: "Images, PDF, Word or Excel — up to 10 MB per file",
    createSuccess: "Activity submitted for review.",
    unauthorizedProfile: "This account is inactive or has no assigned role.",
    adminAction: "Update activity status",
    noTeams: "No teams available.",
    teamsDescription: "Registered teams and their account status.",
    monthlyReport: "Monthly and annual reports",
    reportsDescription: "Archived reports will appear here when reporting is configured.",
    calendarDescription: "Submitted activities ordered by event date.",
    chooseCategory: "Choose a category",
    noNotifications: "No new notifications",
    markRead: "Mark all as read",
    connectionError: "Connection error",
  },
} as const;

const statusNames: Record<ActivityStatus, { ar: string; en: string }> = {
  draft: { ar: "مسودة", en: "Draft" },
  pending_review: { ar: "قيد المراجعة", en: "Pending" },
  under_review: { ar: "تحت المراجعة", en: "In review" },
  approved: { ar: "معتمد", en: "Approved" },
  rejected: { ar: "مرفوض", en: "Rejected" },
  requires_modification: { ar: "يتطلب تعديلاً", en: "Needs changes" },
};

const viewIcons = {
  overview: LayoutDashboard,
  activities: ClipboardList,
  teams: Users,
  profile: UserRound,
  members: Users,
  bookings: Building2,
  permits: ShieldCheck,
  calendar: CalendarDays,
  reports: FileBarChart,
} satisfies Record<View, typeof LayoutDashboard>;

const initialForm: ActivityFormValues = {
  title: "",
  category_id: "",
  description: "",
  objectives: "",
  activity_date: "",
  location: "",
  start_time: "",
  end_time: "",
  participants_count: 0,
  target_audience: "",
  organizers: "",
  outcomes: "",
  achievements: "",
  challenges: "",
  recommendations: "",
  additional_notes: "",
};

function isAdmin(role?: UserRole) {
  return role === "admin" || role === "super_admin";
}

function isOperationsSection(view: View): view is "profile" | "members" | "bookings" | "permits" | "reports" {
  return ["profile", "members", "bookings", "permits", "reports"].includes(view);
}

function formatNumber(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US").format(value);
}

function formatDate(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

function getActivityTitle(activity: Activity, locale: Locale) {
  return activity.title || (locale === "ar" ? "نشاط بدون عنوان" : "Untitled activity");
}

function relationLabel(
  relation: Activity["teams"] | Activity["activity_categories"],
  locale: Locale,
) {
  const item = Array.isArray(relation) ? relation[0] : relation;
  return item ? (locale === "ar" ? item.name_ar : item.name_en) : "—";
}

function StatusBadge({ status, locale }: { status: ActivityStatus; locale: Locale }) {
  return (
    <span className={`status-badge status-${status}`}>
      <span className="status-dot" />
      {statusNames[status][locale]}
    </span>
  );
}

function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand-lockup ${compact ? "brand-lockup-compact" : ""}`}>
      <Image
        src="/images/faculty-logo.jpg"
        alt="شعار كلية الهندسة — جامعة المنصورة"
        width={64}
        height={64}
        priority
        className="brand-logo"
      />
      <span className="brand-copy">
        <strong>نشاطي</strong>
        <span>منصة متابعة أنشطة الفرق الطلابية</span>
      </span>
    </div>
  );
}

function LoginScreen({
  supabase,
  locale,
  setLocale,
}: {
  supabase: SupabaseClient;
  locale: Locale;
  setLocale: (locale: Locale) => void;
}) {
  const t = copy[locale];
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (authError) setError(authError.message);
    setBusy(false);
  }

  async function signUp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (fullName.trim().length < 2) {
      setError(t.fullNameRequired);
      return;
    }
    if (password.length < 8) {
      setError(t.passwordLength);
      return;
    }
    if (password !== confirmPassword) {
      setError(t.passwordMismatch);
      return;
    }

    setBusy(true);
    const { error: authError } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          phone: phone.trim(),
        },
      },
    });

    if (authError) {
      setError(t.signUpFailed);
    } else {
      setMode("sign-in");
      setPassword("");
      setConfirmPassword("");
      setMessage(t.signUpPending);
    }
    setBusy(false);
  }

  async function resetPassword() {
    if (!email.trim()) {
      setError(locale === "ar" ? "اكتب بريدك الإلكتروني أولاً." : "Enter your email address first.");
      return;
    }
    setBusy(true);
    setError("");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    if (resetError) setError(resetError.message);
    else setMessage(locale === "ar" ? "إذا كان البريد مسجلاً، ستصلك رسالة لإعادة تعيين كلمة المرور." : "If the email is registered, a reset link will be sent.");
    setBusy(false);
  }

  return (
    <main className="auth-page" dir={locale === "ar" ? "rtl" : "ltr"}>
      <div className="auth-brand"><BrandLockup /></div>
      <button className="locale-toggle auth-locale" onClick={() => setLocale(locale === "ar" ? "en" : "ar")}>
        {locale === "ar" ? "English" : "العربية"}
      </button>
      <section className="auth-card">
        <div className="auth-seal-wrap"><Image src="/images/faculty-logo.jpg" alt="" width={100} height={100} /></div>
        <span className="eyebrow">{locale === "ar" ? "جامعة المنصورة · كلية الهندسة" : "Mansoura University · Faculty of Engineering"}</span>
        <h1>{mode === "sign-in" ? t.loginTitle : t.signUpTitle}</h1>
        <p>{mode === "sign-in"
          ? (locale === "ar" ? "سجّل الدخول بحسابك المؤسسي لمتابعة أنشطة فريقك." : "Sign in with your faculty account to manage student activities.")
          : t.signUpDescription}</p>
        <form className="auth-form" onSubmit={mode === "sign-in" ? signIn : signUp}>
          {mode === "sign-up" && <>
            <label>{t.fullName}<input type="text" autoComplete="name" required minLength={2} maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
            <label>{t.phoneOptional}<input type="tel" autoComplete="tel" maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
          </>}
          <label>{t.email}<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@mans.edu.eg" /></label>
          <label>{t.password}<input type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required minLength={mode === "sign-up" ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {mode === "sign-up" && <label>{t.confirmPassword}<input type="password" autoComplete="new-password" required minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>}
          {mode === "sign-up" && <p className="auth-signup-note">{t.signUpSecurityNote}</p>}
          {error && <p className="inline-message error-message" role="alert">{error}</p>}
          {message && <p className="inline-message success-message" role="status">{message}</p>}
          <button className="button button-primary auth-submit" disabled={busy}>
            {busy ? t.loading : mode === "sign-in" ? t.signIn : t.signUp}
            {mode === "sign-in" ? <ArrowDownLeft size={17} /> : <UserRoundPlus size={17} />}
          </button>
        </form>
        {mode === "sign-in" && <button className="text-button reset-link" onClick={resetPassword} disabled={busy}>{t.resetPassword}</button>}
        <button
          className="text-button auth-mode-toggle"
          type="button"
          disabled={busy}
          onClick={() => {
            setMode((current) => current === "sign-in" ? "sign-up" : "sign-in");
            setError("");
            setMessage("");
            setPassword("");
            setConfirmPassword("");
          }}
        >
          {mode === "sign-in" ? t.createAccount : t.backToSignIn}
        </button>
        <div className="auth-security"><ShieldCheck size={16} /><span>{locale === "ar" ? "تُدار الصلاحيات بأمان عبر Supabase وقواعد الوصول." : "Access is secured by Supabase authentication and database policies."}</span></div>
      </section>
      <div className="auth-footer">{locale === "ar" ? "كلية الهندسة — جامعة المنصورة" : "Faculty of Engineering — Mansoura University"}</div>
    </main>
  );
}

function ActivityForm({
  supabase,
  teamId,
  userId,
  categories,
  locale,
  onClose,
  onCreated,
  existingActivity,
}: {
  supabase: SupabaseClient;
  teamId: string;
  userId: string;
  categories: Category[];
  locale: Locale;
  onClose: () => void;
  onCreated: (activity: Activity, notice: Notice) => void;
  existingActivity?: Activity;
}) {
  const t = copy[locale];
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [fileError, setFileError] = useState("");
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ActivityFormValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: existingActivity ? {
      title: existingActivity.title,
      category_id: existingActivity.category_id,
      description: existingActivity.description ?? "",
      objectives: existingActivity.objectives ?? "",
      activity_date: existingActivity.activity_date,
      location: existingActivity.location,
      start_time: existingActivity.start_time ?? "",
      end_time: existingActivity.end_time ?? "",
      participants_count: existingActivity.participants_count,
      target_audience: existingActivity.target_audience ?? "",
      organizers: existingActivity.organizers ?? "",
      outcomes: existingActivity.outcomes ?? "",
      achievements: existingActivity.achievements ?? "",
      challenges: existingActivity.challenges ?? "",
      recommendations: existingActivity.recommendations ?? "",
      additional_notes: existingActivity.additional_notes ?? "",
    } : initialForm,
  });

  function updateFiles(fileList: FileList | null) {
    if (!fileList) return;
    const selected = Array.from(fileList);
    const invalid = selected.find((file) => file.size > uploadLimit || !allowedMimeTypes.has(file.type));
    if (invalid) {
      setFileError(locale === "ar"
        ? `الملف "${invalid.name}" غير مدعوم أو يتجاوز 10 MB.`
        : `"${invalid.name}" is unsupported or exceeds 10 MB.`);
      return;
    }
    setFileError("");
    setFiles((current) => [...current, ...selected].slice(0, 8));
  }

  async function submit(values: ActivityFormValues) {
    setUploading(true);
    setFormError("");
    const saved = existingActivity
      ? await supabase.from("activities").update({
          ...values,
          status: "pending_review",
          submitted_at: new Date().toISOString(),
        }).eq("id", existingActivity.id)
          .select("*,activity_categories(name_ar,name_en),teams(name_ar,name_en)")
          .single()
      : await supabase.from("activities").insert({
          ...values,
          team_id: teamId,
          submitted_by: userId,
          status: "pending_review",
          submitted_at: new Date().toISOString(),
        })
          .select("*,activity_categories(name_ar,name_en),teams(name_ar,name_en)")
          .single();
    const { data: activity, error } = saved;

    if (error || !activity) {
      setUploading(false);
      setFormError(error?.message ?? t.requestFailed);
      return;
    }

    for (const file of files) {
      const bucket = file.type.startsWith("image/") ? "activity-images" : "activity-documents";
      const path = `${teamId}/${activity.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (uploadError) {
        setUploading(false);
        onCreated(activity as Activity, {
          kind: "error",
          text: locale === "ar"
            ? `حُفظ النشاط، لكن تعذّر رفع "${file.name}". ${uploadError.message}`
            : `Activity saved, but "${file.name}" could not be uploaded. ${uploadError.message}`,
        });
        return;
      }

      const { error: attachmentError } = await supabase.from("activity_attachments").insert({
        activity_id: activity.id,
        file_name: file.name,
        file_path: path,
        file_type: file.type,
        file_size: file.size,
        uploaded_by: userId,
      });
      if (attachmentError) {
        setUploading(false);
        onCreated(activity as Activity, {
          kind: "error",
          text: locale === "ar"
            ? `حُفظ النشاط، لكن تعذّر تسجيل بيانات المرفق "${file.name}". ${attachmentError.message}`
            : `Activity saved, but attachment metadata for "${file.name}" failed. ${attachmentError.message}`,
        });
        return;
      }
    }

    reset(initialForm);
    setFiles([]);
    setUploading(false);
    onCreated(activity as Activity, {
      kind: "success",
      text: existingActivity
        ? locale === "ar" ? "تم تحديث النشاط وإعادة إرساله للمراجعة." : "Activity updated and resubmitted for review."
        : t.createSuccess,
    });
  }

  const errorText = (name: keyof ActivityFormValues) => errors[name]?.message;

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="activity-modal" role="dialog" aria-modal="true" aria-labelledby="activity-form-title">
        <div className="modal-heading">
          <div><span className="eyebrow">{locale === "ar" ? "توثيق نشاط" : "Activity documentation"}</span><h2 id="activity-form-title">{t.addActivity}</h2></div>
          <button className="icon-button" aria-label={t.cancel} onClick={onClose}><X size={20} /></button>
        </div>
        <form className="activity-form" onSubmit={handleSubmit(submit)}>
          {formError && <p className="inline-message error-message">{formError}</p>}
          <div className="form-grid">
            <label className="field-span-2">{t.title}<input {...register("title")} placeholder={locale === "ar" ? "مثال: ورشة التصميم الهندسي" : "e.g. Engineering design workshop"} />{errorText("title") && <small className="field-error">{errorText("title")}</small>}</label>
            <label>{t.category}<select {...register("category_id")} defaultValue=""><option value="">{t.chooseCategory}</option>{categories.map((category) => <option key={category.id} value={category.id}>{locale === "ar" ? category.name_ar : category.name_en}</option>)}</select>{errorText("category_id") && <small className="field-error">{errorText("category_id")}</small>}</label>
            <label>{t.activityDate}<input type="date" {...register("activity_date")} />{errorText("activity_date") && <small className="field-error">{errorText("activity_date")}</small>}</label>
            <label className="field-span-2">{t.description}<textarea rows={3} {...register("description")} />{errorText("description") && <small className="field-error">{errorText("description")}</small>}</label>
            <label className="field-span-2">{t.objectives}<textarea rows={2} {...register("objectives")} />{errorText("objectives") && <small className="field-error">{errorText("objectives")}</small>}</label>
            <label>{t.location}<input {...register("location")} />{errorText("location") && <small className="field-error">{errorText("location")}</small>}</label>
            <label>{t.target}<input {...register("target_audience")} />{errorText("target_audience") && <small className="field-error">{errorText("target_audience")}</small>}</label>
            <label>{t.startTime}<input type="time" {...register("start_time")} />{errorText("start_time") && <small className="field-error">{errorText("start_time")}</small>}</label>
            <label>{t.endTime}<input type="time" {...register("end_time")} />{errorText("end_time") && <small className="field-error">{errorText("end_time")}</small>}</label>
            <label>{t.participantsLabel}<input type="number" min="0" {...register("participants_count", { valueAsNumber: true })} />{errorText("participants_count") && <small className="field-error">{errorText("participants_count")}</small>}</label>
            <label>{t.organizers}<input {...register("organizers")} />{errorText("organizers") && <small className="field-error">{errorText("organizers")}</small>}</label>
            <label className="field-span-2">{t.outcomes}<textarea rows={2} {...register("outcomes")} />{errorText("outcomes") && <small className="field-error">{errorText("outcomes")}</small>}</label>
            <label>{t.achievements}<textarea rows={2} {...register("achievements")} /></label>
            <label>{t.challenges}<textarea rows={2} {...register("challenges")} /></label>
            <label>{t.recommendations}<textarea rows={2} {...register("recommendations")} /></label>
            <label>{t.notes}<textarea rows={2} {...register("additional_notes")} /></label>
            <div className="field-span-2 upload-field">
              <span className="field-label">{t.attachments}</span>
              <label className="upload-drop">
                <input type="file" multiple accept="image/jpeg,image/png,image/webp,.pdf,.doc,.docx,.xls,.xlsx" onChange={(event) => updateFiles(event.target.files)} />
                <Plus size={18} /><span>{locale === "ar" ? "اختر الملفات" : "Choose files"}</span><small>{t.attachmentHint}</small>
              </label>
              {files.length > 0 && <div className="file-chip-list">{files.map((file, index) => <span className="file-chip" key={`${file.name}-${index}`}>{file.name}<button type="button" aria-label={locale === "ar" ? "إزالة الملف" : "Remove file"} onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}><X size={13} /></button></span>)}</div>}
              {fileError && <small className="field-error">{fileError}</small>}
            </div>
          </div>
          <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>{t.cancel}</button><button type="submit" className="button button-primary" disabled={isSubmitting || uploading}>{isSubmitting || uploading ? t.loading : t.save}<ArrowDownLeft size={17} /></button></div>
        </form>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon: Icon,
  tone,
  footnote,
}: {
  label: string;
  value: number;
  icon: typeof Users;
  tone: string;
  footnote?: string;
}) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone}`}><Icon size={20} strokeWidth={1.8} /></div>
      <div className="metric-copy"><span>{label}</span><strong>{new Intl.NumberFormat("ar-EG").format(value)}</strong>{footnote && <small>{footnote}</small>}</div>
      <span className="metric-spark" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></span>
    </article>
  );
}

function EmptyState({ title, hint }: { title: string; hint: string }) {
  return <div className="empty-state"><div className="empty-state-icon"><ActivityIcon size={22} /></div><strong>{title}</strong><p>{hint}</p></div>;
}

function CalendarView({
  month,
  activities,
  teams,
  locale,
  onMonthChange,
  onSelect,
}: {
  month: string;
  activities: Activity[];
  teams: Team[];
  locale: Locale;
  onMonthChange: (month: string) => void;
  onSelect: (activity: Activity) => void;
}) {
  const [teamFilter, setTeamFilter] = useState("");
  const monthDate = month ? new Date(`${month}-01T00:00:00`) : null;
  const cells = (() => {
    if (!monthDate) return [];
    const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
    const offset = first.getDay();
    const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
    const dayCount = Math.ceil((offset + daysInMonth) / 7) * 7;
    return Array.from({ length: dayCount }, (_, index) => {
      const day = index - offset + 1;
      if (day < 1 || day > daysInMonth) return null;
      return `${month}-${String(day).padStart(2, "0")}`;
    });
  })();
  const weekdays = locale === "ar"
    ? ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function shiftMonth(amount: number) {
    if (!monthDate) return;
    const shifted = new Date(monthDate.getFullYear(), monthDate.getMonth() + amount, 1);
    onMonthChange(`${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, "0")}`);
  }

  return (
    <section className="panel calendar-panel">
      <div className="calendar-toolbar">
        <div><h2>{locale === "ar" ? "جدول الأنشطة" : "Activity calendar"}</h2><p>{locale === "ar" ? "استعرض الأنشطة حسب موعد تنفيذها." : "Browse activities by their scheduled date."}</p></div>
        <div className="calendar-controls">
          <label className="filter-control"><Filter size={15} /><select value={teamFilter} onChange={(event) => setTeamFilter(event.target.value)}><option value="">{locale === "ar" ? "كل الفرق" : "All teams"}</option>{teams.map((team) => <option key={team.id} value={team.id}>{locale === "ar" ? team.name_ar : team.name_en}</option>)}</select></label>
          <div className="month-switcher"><button className="icon-button" onClick={() => shiftMonth(-1)} aria-label={locale === "ar" ? "الشهر السابق" : "Previous month"}><ChevronRight size={17} /></button><strong>{monthDate ? new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", { month: "long", year: "numeric" }).format(monthDate) : "—"}</strong><button className="icon-button" onClick={() => shiftMonth(1)} aria-label={locale === "ar" ? "الشهر التالي" : "Next month"}><ChevronLeft size={17} /></button></div>
        </div>
      </div>
      <div className="calendar-grid" role="grid" aria-label={locale === "ar" ? "تقويم الأنشطة" : "Activity calendar"}>
        {weekdays.map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
        {cells.map((date, index) => {
          const dayActivities = date ? activities.filter((activity) =>
            activity.activity_date === date && (!teamFilter || activity.team_id === teamFilter),
          ) : [];
          return <div className={`calendar-cell ${date ? "" : "calendar-cell-empty"}`} key={date ?? `empty-${index}`}>
            {date && <><span className="calendar-day">{Number(date.slice(-2))}</span><div className="calendar-events">{dayActivities.slice(0, 3).map((activity) => <button className={`calendar-event event-${activity.status}`} key={activity.id} onClick={() => onSelect(activity)} title={activity.title}>{activity.title}</button>)}{dayActivities.length > 3 && <span className="calendar-more">+{dayActivities.length - 3} {locale === "ar" ? "أخرى" : "more"}</span>}</div></>}
          </div>;
        })}
      </div>
    </section>
  );
}

export default function StudentTeamsDashboard() {
  const [locale, setLocale] = useState<Locale>("ar");
  const t = copy[locale];
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [sessionChecked, setSessionChecked] = useState(() => getSupabaseClient() === null);
  const [today, setToday] = useState("");
  const [calendarMonth, setCalendarMonth] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamLeaders, setTeamLeaders] = useState<TeamLeaderChoice[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [view, setView] = useState<View>("overview");
  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const date = new Date().toISOString().slice(0, 10);
      setToday(date);
      setCalendarMonth(date.slice(0, 7));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setPageError(error.message);
      setSession(data.session);
      setSessionChecked(true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setProfile(null);
      setPageError("");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const loadWorkspace = useCallback(async () => {
    if (!supabase || !session) return;
    setLoading(true);
    setPageError("");
    const [profileResult, activitiesResult, teamsResult, categoriesResult, notificationsResult, teamLeadersResult] = await Promise.all([
      supabase.from("profiles").select("id,full_name,email,phone,role,is_active").eq("id", session.user.id).single(),
      supabase.from("activities").select("*,activity_categories(name_ar,name_en),teams(name_ar,name_en)").order("activity_date", { ascending: false }),
      supabase.from("teams").select("id,name_ar,name_en,is_active,leader_id").order("name_ar"),
      supabase.from("activity_categories").select("id,name_ar,name_en").eq("is_active", true).order("name_ar"),
      supabase.from("notifications").select("id,title,message,is_read,created_at").eq("user_id", session.user.id).order("created_at", { ascending: false }).limit(20),
      supabase.from("profiles").select("id,full_name,email,is_active").eq("role", "team_leader").order("full_name"),
    ]);

    const firstError = profileResult.error ?? activitiesResult.error ?? teamsResult.error ?? categoriesResult.error ?? notificationsResult.error ?? teamLeadersResult.error;
    if (firstError) setPageError(firstError.message);
    else {
      setProfile(profileResult.data);
      setActivities(activitiesResult.data ?? []);
      setTeams(teamsResult.data ?? []);
      setTeamLeaders(teamLeadersResult.data ?? []);
      setCategories(categoriesResult.data ?? []);
      setNotifications(notificationsResult.data ?? []);
    }
    setLoading(false);
  }, [session, supabase]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadWorkspace(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadWorkspace]);

  useEffect(() => {
    if (!supabase || !session) return;
    const channel = supabase
      .channel(`notifications-${session.user.id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${session.user.id}`,
      }, (payload) => {
        setNotifications((current) => [payload.new as Notification, ...current].slice(0, 20));
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [session, supabase]);

  const userRole = profile?.role;
  const isLeader = userRole === "team_leader";
  const isPreview = !supabase;
  const leaderTeamId = teams.find((team) => team.leader_id === profile?.id)?.id;

  const visibleActivities = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return activities.filter((activity) => {
      const team = Array.isArray(activity.teams) ? activity.teams[0] : activity.teams;
      const searchable = `${activity.title} ${team?.name_ar ?? ""} ${team?.name_en ?? ""}`.toLocaleLowerCase();
      return (!query || searchable.includes(query))
        && (!statusFilter || activity.status === statusFilter);
    });
  }, [activities, search, statusFilter]);

  const summary = useMemo(() => {
    const currentMonth = today ? new Date(`${today}T00:00:00`) : null;
    return {
      total: activities.length,
      approved: activities.filter((activity) => activity.status === "approved").length,
      pending: activities.filter((activity) => ["pending_review", "under_review"].includes(activity.status)).length,
      participants: activities.reduce((sum, activity) => sum + (activity.participants_count || 0), 0),
      thisMonth: activities.filter((activity) => {
        const date = new Date(`${activity.activity_date}T00:00:00`);
        return currentMonth !== null && date.getMonth() === currentMonth.getMonth() && date.getFullYear() === currentMonth.getFullYear();
      }).length,
      activeTeams: teams.filter((team) => team.is_active).length,
    };
  }, [activities, teams, today]);

  const chartData = useMemo(() => {
    if (!today) return [];
    const now = new Date(`${today}T00:00:00`);
    return Array.from({ length: 6 }, (_, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      const count = activities.filter((activity) => {
        const date = new Date(`${activity.activity_date}T00:00:00`);
        return date.getMonth() === month.getMonth() && date.getFullYear() === month.getFullYear();
      }).length;
      return {
        month: new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", { month: "short" }).format(month),
        total: count,
      };
    });
  }, [activities, locale, today]);

  const statusData = useMemo(() => statuses.map((status, index) => ({
    name: statusNames[status][locale],
    value: activities.filter((activity) => activity.status === status).length,
    color: palette[index],
  })), [activities, locale]);

  const navItems: View[] = isLeader
    ? ["overview", "activities", "members", "bookings", "permits", "reports", "calendar", "profile"]
    : ["overview", "activities", "teams", "members", "bookings", "permits", "reports", "calendar", "profile"];
  const viewLabel: Record<View, string> = {
    overview: t.overview,
    activities: t.activities,
    teams: t.teams,
    profile: t.profile,
    members: t.members,
    bookings: t.bookings,
    permits: t.permits,
    calendar: t.calendar,
    reports: t.reports,
  };
  const pageTitle = view === "overview" ? t.dashboard : viewLabel[view];

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setNotice({ kind: "error", text: error.message });
  }

  async function assignTeamLeader(teamId: string, leaderId: string) {
    if (!supabase || !profile || !isAdmin(profile.role)) return;
    const { error } = await supabase.rpc("assign_team_leader", {
      target_team_id: teamId,
      target_profile_id: leaderId || null,
    });
    if (error) {
      setNotice({ kind: "error", text: error.message });
      return;
    }
    setNotice({ kind: "success", text: locale === "ar" ? "تم ربط قائد الفريق وتفعيل حسابه." : "Team leader assigned and account activated." });
    await loadWorkspace();
  }

  async function changeStatus(activity: Activity, status: ActivityStatus, comment?: string): Promise<boolean> {
    if (!supabase || !profile || !isAdmin(profile.role)) return false;
    const comments: Record<ActivityStatus, string> = {
      draft: "تحديث الحالة",
      pending_review: "إعادة إرسال للمراجعة",
      under_review: "بدأت الإدارة مراجعة النشاط",
      approved: "تم اعتماد النشاط",
      rejected: "تم رفض النشاط",
      requires_modification: "يرجى تعديل بيانات النشاط",
    };
    const { error } = await supabase.rpc("review_activity", {
      target_activity_id: activity.id,
      new_status: status,
      review_comment: comment ?? comments[status],
    });
    if (error) {
      setNotice({ kind: "error", text: error.message });
      return false;
    }
    setSelectedActivity((current) => current?.id === activity.id ? { ...current, status } : current);
    setNotice({ kind: "success", text: locale === "ar" ? "تم تحديث حالة النشاط." : "Activity status updated." });
    await loadWorkspace();
    return true;
  }

  async function addComment(activity: Activity, comment: string): Promise<string | null> {
    if (!supabase || !profile) return t.requestFailed;
    const { error } = await supabase.from("activity_comments").insert({
      activity_id: activity.id,
      user_id: profile.id,
      comment,
      is_administrative: isAdmin(profile.role),
    });
    if (error) return error.message;
    setNotice({ kind: "success", text: locale === "ar" ? "تم إضافة التعليق." : "Comment added." });
    return null;
  }

  async function markAllRead() {
    if (!supabase || !session) return;
    const { error } = await supabase.from("notifications").update({ is_read: true }).eq("user_id", session.user.id).eq("is_read", false);
    if (error) setNotice({ kind: "error", text: error.message });
    else setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
  }

  function onCreated(activity: Activity, nextNotice: Notice) {
    setShowForm(false);
    setEditingActivity(null);
    setActivities((current) => current.some((item) => item.id === activity.id)
      ? current.map((item) => item.id === activity.id ? activity : item)
      : [activity, ...current]);
    setNotice(nextNotice);
  }

  if (!sessionChecked) {
    return <main className="loading-screen" dir={locale === "ar" ? "rtl" : "ltr"}><BrandLockup /><span className="loading-spinner" />{t.loading}</main>;
  }

  if (supabase && !session) return <LoginScreen supabase={supabase} locale={locale} setLocale={setLocale} />;

  if (profile && !profile.is_active) {
    return <main className="inactive-screen" dir={locale === "ar" ? "rtl" : "ltr"}><BrandLockup /><ShieldCheck size={42} /><h1>{t.pendingApprovalTitle}</h1><p>{t.pendingApprovalDescription}</p><button className="button button-primary" onClick={signOut}>{t.signOut}</button></main>;
  }

  if (supabase && session && !profile && !loading && !pageError) {
    return <main className="loading-screen" dir={locale === "ar" ? "rtl" : "ltr"}><BrandLockup /><span className="loading-spinner" />{t.loading}</main>;
  }

  return (
    <main className="app-shell" dir={locale === "ar" ? "rtl" : "ltr"}>
      <div className={`mobile-scrim ${mobileNavOpen ? "is-visible" : ""}`} onClick={() => setMobileNavOpen(false)} />
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand"><BrandLockup compact /><button className="mobile-close icon-button" onClick={() => setMobileNavOpen(false)} aria-label={t.cancel}><X size={18} /></button></div>
        <div className="sidebar-caption">{locale === "ar" ? "القائمة الرئيسية" : "WORKSPACE"}</div>
        <nav className="sidebar-nav" aria-label={locale === "ar" ? "التنقل الرئيسي" : "Main navigation"}>
          {navItems.map((item) => {
            const Icon = viewIcons[item];
            return <button key={item} className={`nav-link ${view === item ? "nav-link-active" : ""}`} onClick={() => { setView(item); setMobileNavOpen(false); }}>
              <Icon size={19} strokeWidth={1.8} /><span>{viewLabel[item]}</span>{item === "activities" && activities.length > 0 && <span className="nav-count">{formatNumber(activities.length, locale)}</span>}
            </button>;
          })}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-help"><div className="help-icon"><CircleHelp size={17} /></div><strong>{locale === "ar" ? "هل تحتاج إلى مساعدة؟" : "Need help?"}</strong><p>{locale === "ar" ? "تواصل مع إدارة الكلية للدعم الفني." : "Contact faculty administration for support."}</p><span className="sidebar-help-contact">{locale === "ar" ? "تواصل مع الإدارة" : "Contact administration"}<ArrowUpLeft size={14} /></span></div>
        <div className="sidebar-footer"><span className="online-indicator" />{locale === "ar" ? "نظام إدارة الأنشطة" : "Activity management"}<span className="version-label">v1.0</span></div>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <div className="topbar-start">
            <button className="mobile-menu icon-button" onClick={() => setMobileNavOpen(true)} aria-label={locale === "ar" ? "فتح القائمة" : "Open menu"}><Menu size={21} /></button>
            <div className="breadcrumb"><span>{locale === "ar" ? "كلية الهندسة" : "Faculty of Engineering"}</span><span className="breadcrumb-slash">/</span><strong>{viewLabel[view]}</strong></div>
          </div>
          <div className="topbar-actions">
            <label className="global-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.search} aria-label={t.search} /><kbd>⌘ K</kbd></label>
            <div className="notification-wrap">
              <button className={`icon-button notification-button ${showNotifications ? "icon-button-active" : ""}`} onClick={() => setShowNotifications((value) => !value)} aria-label={locale === "ar" ? "الإشعارات" : "Notifications"}>
                <Bell size={19} />{notifications.some((item) => !item.is_read) && <span className="notification-dot" />}
              </button>
              {showNotifications && <div className="notification-panel"><div className="notification-heading"><strong>{locale === "ar" ? "الإشعارات" : "Notifications"}</strong><button className="text-button" onClick={markAllRead}>{t.markRead}</button></div>{notifications.length === 0 ? <p className="notification-empty">{t.noNotifications}</p> : notifications.map((item) => <div className={`notification-item ${item.is_read ? "" : "notification-unread"}`} key={item.id}><span className="notification-symbol"><Bell size={14} /></span><div><strong>{item.title}</strong><p>{item.message}</p><small>{new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.created_at))}</small></div></div>)}</div>}
            </div>
            <button className="locale-toggle" onClick={() => setLocale(locale === "ar" ? "en" : "ar")}>{locale === "ar" ? "EN" : "عربي"}</button>
            <div className="profile-menu"><div className="profile-avatar">{profile?.full_name?.trim().charAt(0) || "م"}</div><div className="profile-details"><strong>{profile?.full_name ?? (locale === "ar" ? "مساحة معاينة" : "Preview workspace")}</strong><span>{profile ? (isLeader ? (locale === "ar" ? "قائد فريق" : "Team leader") : (locale === "ar" ? "إدارة الكلية" : "Faculty administrator")) : t.configRequired}</span></div>{supabase && <button className="icon-button signout-button" onClick={signOut} aria-label={t.signOut} title={t.signOut}><LogOut size={17} /></button>}</div>
          </div>
        </header>

        <div className="content-wrap">
          {isPreview && <div className="setup-banner"><div className="setup-banner-icon"><Settings2 size={18} /></div><div><strong>{t.setupTitle}</strong><span>{t.setupText}</span></div><code>.env.local</code></div>}
          {pageError && <div className="notice-banner error-message"><span>{t.connectionError}: {pageError}</span><button className="icon-button" onClick={() => setPageError("")} aria-label={t.cancel}><X size={16} /></button></div>}
          {notice && <div className={`notice-banner ${notice.kind === "error" ? "error-message" : "success-message"}`}><span>{notice.text}</span><button className="icon-button" onClick={() => setNotice(null)} aria-label={t.cancel}><X size={16} /></button></div>}

          <div className="page-heading">
            <div><div className="eyebrow">{locale === "ar" ? "كلية الهندسة — جامعة المنصورة" : "Faculty of Engineering — Mansoura University"}</div><h1>{view === "overview" && profile ? `${t.greeting}، ${profile.full_name.split(" ")[0]}` : pageTitle}</h1><p>{view === "overview" ? t.overviewText : view === "teams" ? t.teamsDescription : view === "calendar" ? t.calendarDescription : view === "reports" ? locale === "ar" ? "سلّم التقارير الشهرية وتابع حالة مراجعتها." : "Submit monthly reports and follow their review status." : view === "profile" ? locale === "ar" ? "راجع بيانات الحساب والفريق المرتبط به." : "Review your account and assigned team." : view === "members" ? locale === "ar" ? "إدارة بيانات أعضاء الفريق." : "Manage your team member records." : view === "bookings" ? locale === "ar" ? "قدّم طلبات حجز القاعات وتابعها." : "Request rooms and track booking decisions." : view === "permits" ? locale === "ar" ? "تابع طلبات التصاريح وملاحظات الإدارة." : "Track permit requests and administration notes." : locale === "ar" ? "تابع النشاطات وراجع حالتها وسجل إنجازات الفرق." : "Track activity submissions, review status, and team achievements."}</p></div>
            <div className="heading-actions"><span className="updated-note"><span className={`online-indicator ${isPreview ? "indicator-muted" : ""}`} />{isPreview ? t.configRequired : loading ? t.loading : locale === "ar" ? "بيانات مباشرة" : "Live data"}</span>{(isLeader || isPreview) && <button className="button button-primary" onClick={() => { if (!leaderTeamId) { setNotice({ kind: "error", text: locale === "ar" ? "لا يوجد فريق مرتبط بهذا الحساب." : "No team is assigned to this account." }); return; } setShowForm(true); }} disabled={isPreview || !leaderTeamId}><Plus size={18} />{t.newActivity}</button>}</div>
          </div>

          {view === "overview" && (
            <>
              <section className="metrics-grid" aria-label={locale === "ar" ? "إحصائيات الأنشطة" : "Activity statistics"}>
                {isLeader ? <>
                  <MetricCard label={t.submitted} value={summary.total} icon={ActivityIcon} tone="navy-tone" />
                  <MetricCard label={t.approved} value={summary.approved} icon={CheckCheck} tone="green-tone" />
                  <MetricCard label={t.pending} value={summary.pending} icon={Clock3} tone="orange-tone" />
                  <MetricCard label={t.participants} value={summary.participants} icon={Users} tone="purple-tone" />
                </> : <>
                  <MetricCard label={t.totalTeams} value={teams.length} icon={Users} tone="navy-tone" footnote={locale === "ar" ? "في قاعدة بيانات الكلية" : "in faculty database"} />
                  <MetricCard label={t.activeTeams} value={summary.activeTeams} icon={ShieldCheck} tone="green-tone" />
                  <MetricCard label={t.submitted} value={summary.total} icon={ClipboardList} tone="blue-tone" />
                  <MetricCard label={t.approved} value={summary.approved} icon={CheckCheck} tone="green-tone" />
                  <MetricCard label={t.pending} value={summary.pending} icon={Clock3} tone="orange-tone" />
                  <MetricCard label={t.participants} value={summary.participants} icon={Users} tone="purple-tone" />
                </>}
              </section>

              <section className="charts-grid">
                <article className="panel trend-panel">
                  <div className="panel-heading"><div><h2>{t.trend}</h2><p>{locale === "ar" ? "عدد الأنشطة حسب تاريخ النشاط" : "Activities by event date"}</p></div><span className="panel-period">{locale === "ar" ? "آخر ٦ أشهر" : "Last 6 months"}<ChevronDown size={14} /></span></div>
                  {activities.length === 0 ? <EmptyState title={t.empty} hint={t.emptyHint} /> : <div className="chart-area"><ResponsiveContainer width="100%" height={260}><BarChart data={chartData} margin={{ top: 16, right: 4, left: -22, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0f5" /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#8290a8", fontSize: 12 }} dy={10} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#8290a8", fontSize: 12 }} /><Tooltip cursor={{ fill: "#f4f6fa" }} contentStyle={{ border: "1px solid #e8ecf3", borderRadius: 12, boxShadow: "0 8px 24px #172b4d12" }} /><Bar dataKey="total" name={locale === "ar" ? "الأنشطة" : "Activities"} fill="#244c9a" radius={[6, 6, 0, 0]} maxBarSize={38} /></BarChart></ResponsiveContainer></div>}
                </article>
                <article className="panel status-panel">
                  <div className="panel-heading"><div><h2>{t.statusBreakdown}</h2><p>{locale === "ar" ? "توزيع الطلبات الحالية" : "Current submission distribution"}</p></div><span className="status-total">{formatNumber(summary.total, locale)}<small>{locale === "ar" ? "نشاط" : "activities"}</small></span></div>
                  {summary.total === 0 ? <EmptyState title={t.empty} hint={t.emptyHint} /> : <><div className="status-chart"><ResponsiveContainer width="100%" height={180}><PieChart><Pie data={statusData.filter((item) => item.value > 0)} dataKey="value" nameKey="name" innerRadius={55} outerRadius={76} paddingAngle={4} stroke="none">{statusData.filter((item) => item.value > 0).map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip contentStyle={{ border: "1px solid #e8ecf3", borderRadius: 12 }} /></PieChart></ResponsiveContainer><div className="donut-center"><strong>{formatNumber(summary.total, locale)}</strong><span>{locale === "ar" ? "نشاط" : "items"}</span></div></div><div className="status-legend">{statusData.filter((item) => item.value > 0).map((item) => <div key={item.name}><span><i style={{ backgroundColor: item.color }} />{item.name}</span><strong>{formatNumber(item.value, locale)}</strong></div>)}</div></>}
                </article>
              </section>

              <ActivityTable
                activities={visibleActivities.slice(0, 6)}
                locale={locale}
                title={t.latest}
                actionLabel={t.allActivities}
                onAction={() => setView("activities")}
                role={userRole}
                onStatusChange={changeStatus}
                onEdit={(activity) => { setEditingActivity(activity); setShowForm(true); }}
                onSelect={setSelectedActivity}
                emptyHint={t.emptyHint}
                emptyTitle={t.empty}
              />
            </>
          )}

          {view === "activities" && <section className="panel table-panel"><div className="panel-heading table-page-heading"><div><h2>{t.activities}</h2><p>{locale === "ar" ? `${formatNumber(visibleActivities.length, locale)} نتيجة` : `${formatNumber(visibleActivities.length, locale)} results`}</p></div><div className="table-controls"><label className="table-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.search} /></label><label className="filter-control"><Filter size={15} /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">{t.filter}</option>{statuses.map((status) => <option key={status} value={status}>{statusNames[status][locale]}</option>)}</select></label></div></div><ActivityTable activities={visibleActivities} locale={locale} role={userRole} onStatusChange={changeStatus} onEdit={(activity) => { setEditingActivity(activity); setShowForm(true); }} onSelect={setSelectedActivity} emptyHint={t.emptyHint} emptyTitle={t.empty} /></section>}

          {view === "teams" && (
            <section className="panel table-panel">
              <div className="panel-heading table-page-heading">
                <div><h2>{t.teams}</h2><p>{locale === "ar" ? "اربط كل فريق بقائد معتمد. يؤدي الربط إلى تفعيل حساب القائد." : "Assign an approved leader to each team. Assignment activates the leader's account."}</p></div>
              </div>
              {teamLeaders.some((leader) => !leader.is_active && !teams.some((team) => team.leader_id === leader.id)) && (
                <div className="pending-leader-list">
                  <strong>{locale === "ar" ? "طلبات قادة الفرق بانتظار الربط" : "Team leader requests awaiting assignment"}</strong>
                  <div>{teamLeaders.filter((leader) => !leader.is_active && !teams.some((team) => team.leader_id === leader.id)).map((leader) => (
                    <span key={leader.id}>{leader.full_name || leader.email} · {leader.email}</span>
                  ))}</div>
                </div>
              )}
              {teams.length === 0 ? <EmptyState title={t.noTeams} hint={t.emptyHint} /> : (
                <div className="table-scroll"><table className="data-table">
                  <thead><tr>
                    <th>{t.team}</th>
                    <th>{locale === "ar" ? "قائد الفريق والحساب" : "Team leader account"}</th>
                    <th>{locale === "ar" ? "حالة الفريق" : "Team status"}</th>
                    <th>{t.submitted}</th>
                    <th>{t.approved}</th>
                  </tr></thead>
                  <tbody>{teams.map((team) => {
                    const teamActivities = activities.filter((activity) => activity.team_id === team.id);
                    const assignedLeader = teamLeaders.find((leader) => leader.id === team.leader_id);
                    return <tr key={team.id}>
                      <td><div className="team-cell"><span className="team-monogram">{(locale === "ar" ? team.name_ar : team.name_en).charAt(0)}</span><strong>{locale === "ar" ? team.name_ar : team.name_en}</strong></div></td>
                      <td>
                        <div className="team-leader-assignment">
                          <span>{assignedLeader?.full_name || (locale === "ar" ? "غير معيّن" : "Unassigned")}</span>
                          {assignedLeader?.email && <small>{assignedLeader.email}{!assignedLeader.is_active ? ` · ${locale === "ar" ? "بانتظار التفعيل" : "Pending activation"}` : ""}</small>}
                          <select
                            aria-label={`${locale === "ar" ? "تعيين قائد لفريق" : "Assign leader to"} ${locale === "ar" ? team.name_ar : team.name_en}`}
                            value={team.leader_id ?? ""}
                            onChange={(event) => void assignTeamLeader(team.id, event.target.value)}
                          >
                            <option value="">{locale === "ar" ? "بدون قائد" : "Unassigned"}</option>
                            {teamLeaders.map((leader) => {
                              const assignedElsewhere = teams.some((otherTeam) => otherTeam.id !== team.id && otherTeam.leader_id === leader.id);
                              return <option key={leader.id} value={leader.id} disabled={assignedElsewhere}>
                                {leader.full_name || leader.email}{assignedElsewhere ? ` · ${locale === "ar" ? "مرتبط بفريق آخر" : "Assigned elsewhere"}` : ""}
                              </option>;
                            })}
                          </select>
                        </div>
                      </td>
                      <td><span className={`status-badge ${team.is_active ? "status-approved" : "status-rejected"}`}><span className="status-dot" />{team.is_active ? (locale === "ar" ? "نشط" : "Active") : (locale === "ar" ? "متوقف" : "Inactive")}</span></td>
                      <td>{formatNumber(teamActivities.length, locale)}</td>
                      <td>{formatNumber(teamActivities.filter((activity) => activity.status === "approved").length, locale)}</td>
                    </tr>;
                  })}</tbody>
                </table></div>
              )}
            </section>
          )}

          {view === "calendar" && <CalendarView month={calendarMonth} activities={visibleActivities} teams={teams} locale={locale} onMonthChange={setCalendarMonth} onSelect={setSelectedActivity} />}

          {isOperationsSection(view) && supabase && profile && (
            <OperationsWorkspace
              section={view}
              supabase={supabase}
              locale={locale}
              profile={profile}
              teams={teams}
              leaderTeamId={leaderTeamId}
              activities={activities}
              onProfileUpdated={() => { void loadWorkspace(); }}
            />
          )}

          <footer className="content-footer"><span>{locale === "ar" ? "كلية الهندسة — جامعة المنصورة" : "Faculty of Engineering — Mansoura University"}</span><span>{locale === "ar" ? "منصة إدارة وتوثيق أنشطة الفرق الطلابية" : "Student teams activity management platform"}</span></footer>
        </div>
      </section>

      {showForm && session && profile && supabase && leaderTeamId && <ActivityForm supabase={supabase} teamId={leaderTeamId} userId={profile.id} categories={categories} locale={locale} onClose={() => { setShowForm(false); setEditingActivity(null); }} onCreated={onCreated} existingActivity={editingActivity ?? undefined} />}
      {selectedActivity && supabase && profile && <ActivityDetailsDialog
        supabase={supabase}
        activity={selectedActivity}
        locale={locale}
        role={userRole}
        onClose={() => setSelectedActivity(null)}
        onReview={changeStatus}
        onAddComment={addComment}
        onEdit={(activity) => { setSelectedActivity(null); setEditingActivity(activity); setShowForm(true); }}
      />}
    </main>
  );
}

function ActivityTable({
  activities,
  locale,
  title,
  actionLabel,
  onAction,
  role,
  onStatusChange,
  onEdit,
  onSelect,
  emptyTitle,
  emptyHint,
}: {
  activities: Activity[];
  locale: Locale;
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  role?: UserRole;
  onStatusChange: (activity: Activity, status: ActivityStatus) => Promise<boolean>;
  onEdit: (activity: Activity) => void;
  onSelect: (activity: Activity) => void;
  emptyTitle: string;
  emptyHint: string;
}) {
  const t = copy[locale];
  return (
    <section className="panel table-panel">
      <div className="panel-heading table-page-heading"><div><h2>{title ?? t.activities}</h2>{title && <p>{locale === "ar" ? "آخر ما أضافته الفرق الطلابية" : "Latest submissions from student teams"}</p>}</div>{actionLabel && onAction && <button className="text-button table-action" onClick={onAction}>{actionLabel}<ArrowDownLeft size={15} /></button>}</div>
      {activities.length === 0 ? <EmptyState title={emptyTitle} hint={emptyHint} /> : <div className="table-scroll"><table className="data-table"><thead><tr><th>{t.activity}</th><th>{t.team}</th><th>{t.category}</th><th>{t.date}</th><th>{t.participantsLabel}</th><th>{t.status}</th>{(isAdmin(role) || role === "team_leader") && <th>{t.actions}</th>}</tr></thead><tbody>{activities.map((activity) => <tr key={activity.id}><td><div className="activity-title-cell"><span className="activity-mark"><ActivityIcon size={15} /></span><button className="activity-title-button" onClick={() => onSelect(activity)}>{getActivityTitle(activity, locale)}</button></div></td><td>{relationLabel(activity.teams, locale)}</td><td><span className="category-label">{relationLabel(activity.activity_categories, locale)}</span></td><td className="date-cell">{formatDate(activity.activity_date, locale)}</td><td>{formatNumber(activity.participants_count, locale)}</td><td><StatusBadge status={activity.status} locale={locale} /></td>{isAdmin(role) && <td><select className="status-select" aria-label={`${t.adminAction}: ${getActivityTitle(activity, locale)}`} value={activity.status} onChange={(event) => { void onStatusChange(activity, event.target.value as ActivityStatus); }}>{statuses.map((status) => <option key={status} value={status}>{statusNames[status][locale]}</option>)}</select></td>}{role === "team_leader" && <td>{["draft", "requires_modification"].includes(activity.status) && <button className="icon-button edit-activity-button" onClick={() => onEdit(activity)} aria-label={locale === "ar" ? "تعديل وإعادة إرسال النشاط" : "Edit and resubmit activity"} title={locale === "ar" ? "تعديل وإعادة إرسال" : "Edit and resubmit"}><Pencil size={15} /></button>}</td>}</tr>)}</tbody></table></div>}
    </section>
  );
}

function ActivityDetailsDialog({
  supabase,
  activity,
  locale,
  role,
  onClose,
  onReview,
  onAddComment,
  onEdit,
}: {
  supabase: SupabaseClient;
  activity: Activity;
  locale: Locale;
  role?: UserRole;
  onClose: () => void;
  onReview: (activity: Activity, status: ActivityStatus, comment?: string) => Promise<boolean>;
  onAddComment: (activity: Activity, comment: string) => Promise<string | null>;
  onEdit: (activity: Activity) => void;
}) {
  const t = copy[locale];
  const [reviews, setReviews] = useState<ActivityReviewEntry[]>([]);
  const [comments, setComments] = useState<ActivityComment[]>([]);
  const [attachments, setAttachments] = useState<ActivityAttachment[]>([]);
  const [comment, setComment] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadDetails() {
      const [reviewsResult, commentsResult, attachmentsResult] = await Promise.all([
        supabase.from("activity_reviews").select("id,reviewer_id,previous_status,new_status,comment,created_at").eq("activity_id", activity.id).order("created_at", { ascending: false }),
        supabase.from("activity_comments").select("id,user_id,comment,is_administrative,created_at").eq("activity_id", activity.id).order("created_at", { ascending: false }),
        supabase.from("activity_attachments").select("id,file_name,file_path,file_type,file_size").eq("activity_id", activity.id).order("created_at", { ascending: true }),
      ]);
      const requestError = reviewsResult.error ?? commentsResult.error ?? attachmentsResult.error;
      if (requestError) {
        if (active) setError(requestError.message);
        return;
      }

      const signedAttachments: Array<
        | { ok: true; attachment: ActivityAttachment }
        | { ok: false; error: string }
      > = await Promise.all((attachmentsResult.data ?? []).map(async (item) => {
        const bucket = item.file_type.startsWith("image/") ? "activity-images" : "activity-documents";
        const { data, error: signedError } = await supabase.storage.from(bucket).createSignedUrl(item.file_path, 300);
        if (signedError) return { ok: false as const, error: signedError.message };
        return { ok: true as const, attachment: { ...item, signed_url: data.signedUrl } };
      }));
      const signedError = signedAttachments.find((item) => !item.ok);
      if (active) {
        setReviews(reviewsResult.data ?? []);
        setComments(commentsResult.data ?? []);
        setAttachments(signedAttachments.filter((item): item is { ok: true; attachment: ActivityAttachment } => item.ok).map((item) => item.attachment));
        if (signedError && !signedError.ok) setError(signedError.error);
      }
    }
    void loadDetails();
    return () => { active = false; };
  }, [activity.id, refreshKey, supabase]);

  const timeline = useMemo(() => [
    ...reviews.map((entry) => ({
      id: `review-${entry.id}`,
      kind: "review" as const,
      date: entry.created_at,
      text: entry.comment || statusNames[entry.new_status][locale],
      label: `${locale === "ar" ? "مراجعة" : "Status update"} · ${statusNames[entry.new_status][locale]}`,
    })),
    ...comments.map((entry) => ({
      id: `comment-${entry.id}`,
      kind: "comment" as const,
      date: entry.created_at,
      text: entry.comment,
      label: entry.is_administrative
        ? (locale === "ar" ? "تعليق إداري" : "Administration comment")
        : (locale === "ar" ? "تعليق الفريق" : "Team comment"),
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()), [comments, locale, reviews]);

  async function submitComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = comment.trim();
    if (!text) return;
    setBusy(true);
    const requestError = await onAddComment(activity, text);
    if (requestError) setError(requestError);
    else {
      setError("");
      setComment("");
      setRefreshKey((value) => value + 1);
    }
    setBusy(false);
  }

  async function review(status: ActivityStatus) {
    setBusy(true);
    const success = await onReview(activity, status, reviewComment.trim());
    if (success) {
      setReviewComment("");
      setRefreshKey((value) => value + 1);
    }
    setBusy(false);
  }

  const leaderCanEdit = role === "team_leader" && ["draft", "requires_modification"].includes(activity.status);
  const reviewTargets: ActivityStatus[] = ["under_review", "approved", "requires_modification", "rejected"];

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="details-modal" role="dialog" aria-modal="true" aria-labelledby="activity-details-title">
        <div className="modal-heading">
          <div><span className="eyebrow">{locale === "ar" ? "تفاصيل النشاط" : "Activity details"}</span><h2 id="activity-details-title">{getActivityTitle(activity, locale)}</h2></div>
          <div className="details-heading-actions"><StatusBadge status={activity.status} locale={locale} /><button className="icon-button" onClick={onClose} aria-label={t.cancel}><X size={20} /></button></div>
        </div>
        <div className="details-body">
          {error && <p className="inline-message error-message">{error}</p>}
          <div className="details-facts">
            <div><span>{t.team}</span><strong>{relationLabel(activity.teams, locale)}</strong></div>
            <div><span>{t.category}</span><strong>{relationLabel(activity.activity_categories, locale)}</strong></div>
            <div><span>{t.activityDate}</span><strong>{formatDate(activity.activity_date, locale)}</strong></div>
            <div><span>{t.location}</span><strong>{activity.location}</strong></div>
            <div><span>{locale === "ar" ? "الوقت" : "Time"}</span><strong>{activity.start_time?.slice(0, 5) ?? "—"} – {activity.end_time?.slice(0, 5) ?? "—"}</strong></div>
            <div><span>{t.participantsLabel}</span><strong>{formatNumber(activity.participants_count, locale)}</strong></div>
            <div><span>{t.target}</span><strong>{activity.target_audience || "—"}</strong></div>
            <div><span>{t.organizers}</span><strong>{activity.organizers || "—"}</strong></div>
          </div>
          <div className="details-copy">
            <section><h3>{t.description}</h3><p>{activity.description || "—"}</p></section>
            <section><h3>{t.objectives}</h3><p>{activity.objectives || "—"}</p></section>
            <section><h3>{t.outcomes}</h3><p>{activity.outcomes || "—"}</p></section>
            {activity.achievements && <section><h3>{t.achievements}</h3><p>{activity.achievements}</p></section>}
            {activity.challenges && <section><h3>{t.challenges}</h3><p>{activity.challenges}</p></section>}
            {activity.recommendations && <section><h3>{t.recommendations}</h3><p>{activity.recommendations}</p></section>}
            {activity.additional_notes && <section><h3>{t.notes}</h3><p>{activity.additional_notes}</p></section>}
          </div>
          <section className="details-section">
            <div className="details-section-heading"><h3>{t.attachments}</h3><span>{formatNumber(attachments.length, locale)}</span></div>
            {attachments.length === 0 ? <p className="details-muted">{locale === "ar" ? "لا توجد مرفقات لهذا النشاط." : "No files attached to this activity."}</p> : <div className="attachment-grid">{attachments.map((item) => <a className="attachment-card" href={item.signed_url} target="_blank" rel="noopener noreferrer" key={item.id}><span className="attachment-preview">{item.file_type.startsWith("image/") ? <Image src={item.signed_url} alt={item.file_name} width={176} height={112} unoptimized /> : <FileBarChart size={25} />}</span><strong>{item.file_name}</strong><small>{(item.file_size / 1024 / 1024).toFixed(1)} MB</small></a>)}</div>}
          </section>
          <section className="details-section">
            <div className="details-section-heading"><h3>{locale === "ar" ? "سجل المراجعة والتعليقات" : "Review history and comments"}</h3><span>{formatNumber(timeline.length, locale)}</span></div>
            {timeline.length === 0 ? <p className="details-muted">{locale === "ar" ? "لا توجد مراجعات أو تعليقات بعد." : "No reviews or comments yet."}</p> : <div className="timeline-list">{timeline.map((item) => <article className="timeline-item" key={item.id}><span className={`timeline-marker ${item.kind}`} /><div><div className="timeline-item-heading"><strong>{item.label}</strong><time>{new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.date))}</time></div><p>{item.text}</p></div></article>)}</div>}
          </section>
          {isAdmin(role) && <section className="details-section review-box"><h3>{locale === "ar" ? "إجراء المراجعة" : "Review action"}</h3><label className="review-comment-label">{locale === "ar" ? "تعليق الإدارة" : "Administration comment"}<textarea rows={3} value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} placeholder={locale === "ar" ? "اكتب ملاحظة للفريق؛ التعليق إلزامي عند الرفض أو طلب التعديل." : "Add a note; required when rejecting or requesting changes."} /></label><div className="review-actions">{reviewTargets.map((status) => <button key={status} className={`button ${status === "approved" ? "button-primary" : "button-quiet"}`} disabled={busy} onClick={() => review(status)}>{statusNames[status][locale]}</button>)}</div></section>}
          {leaderCanEdit && <button className="button button-primary details-edit" onClick={() => onEdit(activity)}><Pencil size={15} />{locale === "ar" ? "تعديل وإعادة إرسال النشاط" : "Edit and resubmit"}</button>}
          <section className="details-section comment-box"><h3>{locale === "ar" ? "إضافة تعليق" : "Add a comment"}</h3><form onSubmit={submitComment}><textarea rows={2} value={comment} onChange={(event) => setComment(event.target.value)} placeholder={locale === "ar" ? "اكتب تعليقك هنا..." : "Write a comment..."} /><button className="button button-primary" disabled={busy || !comment.trim()}>{locale === "ar" ? "إرسال التعليق" : "Post comment"}<ArrowDownLeft size={15} /></button></form></section>
        </div>
      </section>
    </div>
  );
}
