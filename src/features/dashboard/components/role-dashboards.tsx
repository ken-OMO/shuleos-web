"use client";
import { TeachingAssignmentList } from "@/features/teacher/components/teaching-assignment-list";
import Link from "next/link";
import { TeachingCoverage } from "./teaching-coverage";
import { GradesByEducationLevel } from "@/features/leadership/components/grades-by-education-level";
import { teacherAssignmentLabel } from "@/features/teacher/services/teacher-assignment-label";

import { useState } from "react";
import { canManageStaff } from "@/features/administrator/services/school-staff-access-service";
import { canInviteSchoolUsers } from "@/features/administrator/services/school-user-invitation-service";
import { SchoolReadinessSummary } from "@/features/administrator/components/school-readiness-summary";
import { AlertTriangle, BellRing, BookOpen, Building2, CalendarDays, CheckSquare2, ClipboardCheck, GraduationCap, HeartPulse, ListTodo, School, UsersRound, WalletCards } from "lucide-react";
import { DashboardAlertList, DashboardEmptyCalendar, DashboardHeader, DashboardHeaderSkeleton, DashboardKpiCard, DashboardKpiGrid, DashboardMobileSummary, DashboardPage, DashboardQuickActions, DashboardSection, DashboardTaskList, DashboardUnavailableState, DashboardWelcomeCard, type QuickAction } from "@/components/dashboard/dashboard-primitives";
import { DashboardBarChart, type DashboardChartDatum } from "@/components/dashboard/dashboard-charts";
import { useAuthStore } from "@/store/auth-store";
import type { UnknownRecord } from "../dashboard-contract";
import { asRecord, asRecords, nullableNumber, nullableString } from "../dashboard-contract";
import { PortalReceipts } from "./portal-receipts";
import { useAdministratorAlerts, useAdministratorDashboard, useAdministratorPreferences, useAdministratorTasks } from "@/features/administrator/hooks/use-administrator-dashboard";
import { useLeadershipDashboard } from "@/features/leadership/hooks/use-leadership-dashboard";
import type { LeadershipView } from "@/features/leadership/services/leadership-dashboard-service";
import { useTeacherDashboard, useTeacherTasks } from "@/features/teacher/hooks/use-teacher-dashboard";
import { useParentDashboard } from "@/features/parent/hooks/use-parent-dashboard";
import { useLearnerDashboard } from "@/features/learner/hooks/use-learner-dashboard";

function numericData(record: Record<string, number>): DashboardChartDatum[] { return Object.entries(record).map(([name,value])=>({name:name.replaceAll("_"," "),value})); }
function scalarRows(record:UnknownRecord,limit=8){return Object.entries(record).filter(([,v])=>["string","number","boolean"].includes(typeof v)).slice(0,limit);}
function RecordSummary({record,empty="No summary values were returned."}:{record:UnknownRecord;empty?:string}){const rows=scalarRows(record);if(!rows.length)return <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">{empty}</p>;return <dl className="grid gap-3 sm:grid-cols-2">{rows.map(([key,value])=><div key={key} className="rounded-lg bg-muted/45 p-3"><dt className="text-xs capitalize text-muted-foreground">{key.replaceAll("_"," ")}</dt><dd className="mt-1 font-medium">{String(value)}</dd></div>)}</dl>;}
function title(record:UnknownRecord){return String(record.title??record.name??teacherAssignmentLabel(record)??record.learning_area_name??record.subject??record.module??record.type??"Item");}
function SimpleItems({items,empty}:{items:UnknownRecord[];empty:string}){if(!items.length)return <DashboardEmptyCalendar message={empty}/>;return <ul className="divide-y">{items.slice(0,10).map((item,index)=><li className="py-3" key={String(item.id??index)}><p className="text-sm font-medium">{title(item)}</p><p className="mt-1 text-xs text-muted-foreground">{String(item.start_time??item.due_at??item.description??item.created_at??(typeof item.ready==="boolean"?`${item.ready?"Ready":"Not ready"}${typeof item.configuration_complete==="boolean"?` · ${item.configuration_complete?"Configuration complete":"Configuration incomplete"}`:""}`:item.status??""))}</p></li>)}</ul>;}
function useLeadershipView():LeadershipView{const roles=useAuthStore((s)=>s.roles).map((r)=>r.name);if(roles.includes("HOD"))return"hod";if(["Deputy Principal","Deputy Headteacher","Examination Officer","Discipline Lead","Timetable Manager"].some((role)=>roles.includes(role)))return"deputy";if(["Director","School Owner","Finance Officer","Finance Manager"].some((role)=>roles.includes(role)))return"director";return"principal";}

export function AdministratorDashboardView({
  scope,
}: {
  scope: "school" | "platform";
}) {
  const query = useAdministratorDashboard(scope);
  const tasks = useAdministratorTasks();
  const alerts = useAdministratorAlerts();
  const preferences = useAdministratorPreferences();
  const canInvite = useAuthStore(canInviteSchoolUsers);
  const canManage = useAuthStore(canManageStaff);
  if (query.isPending)
    return (
      <DashboardPage>
        <DashboardHeaderSkeleton />
      </DashboardPage>
    );
  if (query.isError || !query.data)
    return (
      <DashboardPage>
        <DashboardUnavailableState onRetry={() => query.refetch()} />
      </DashboardPage>
    );
  const d = query.data;
  const hidden = Array.isArray(asRecord(preferences.data).dashboard_widgets)
    ? (asRecord(preferences.data).dashboard_widgets as string[])
    : [];
  const showHealth = asRecord(preferences.data).show_system_health !== false;
  const actions: QuickAction[] =
    scope === "platform"
      ? [
          {
            title: "View schools",
            description: "Browse registered schools and lifecycle status.",
            href: "/workspace/admin/platform/schools",
            icon: Building2,
            permission: "manage_school_lifecycle",
          },
          {
            title: "Review platform alerts",
            description: "Open the current alert summary.",
            href: "#alerts",
            icon: AlertTriangle,
            permission: "view_admin_alerts",
          },
          {
            title: "Review school lifecycle",
            description: "Inspect the platform distribution.",
            href: "#distribution",
            icon: Building2,
            permission: "manage_school_lifecycle",
          },
        ]
      : [
          ...(canInvite
            ? [
                {
                  title: "Invite school users",
                  description: "Send invitations to staff.",
                  href: "/workspace/admin/school/users",
                  icon: School,
                },
              ]
            : []),
          ...(canManage
            ? [
                {
                  title: "Staff access",
                  description:
                    "Manage Headteacher and School Secretary responsibilities.",
                  href: "/workspace/admin/school/staff-access",
                  icon: UsersRound,
                },
              ]
            : []),
          {
            title: "Review setup",
            description: "Inspect school readiness and missing setup.",
            href: "#readiness",
            icon: School,
            permission: "view_academic_setup_status",
          },
          {
            title: "View alerts",
            description: "Open the current alert list.",
            href: "#alerts",
            icon: AlertTriangle,
            permission: "view_admin_alerts",
          },
          {
            title: "Open action queue",
            description: "Review administrative tasks.",
            href: "#tasks",
            icon: ListTodo,
            permission: "view_admin_tasks",
          },
          {
            title: "Review activity",
            description: "Inspect recent safe audit summaries.",
            href: "#activity",
            icon: ClipboardCheck,
            permission: "view_admin_audit",
          },
        ];
  return (
    <DashboardPage>
      <DashboardHeader
        title={
          scope === "platform" ? "Platform overview" : "School administration"
        }
        description={
          scope === "platform"
            ? "Cross-school operational health without exposing school-private records."
            : "Staff access, school alerts and setup readiness."
        }
        role={
          scope === "platform"
            ? "Platform administrator"
            : "School administrator"
        }
        lastRefreshedAt={d.lastRefreshedAt}
        refreshing={query.isFetching}
        onRefresh={() => query.refetch()}
      />
      {scope === "platform" ? (
        <DashboardWelcomeCard focus="Monitor lifecycle, subscriptions and platform-level exceptions." />
      ) : null}
      {scope === "school" && <TeachingCoverage />}
      <DashboardMobileSummary
        items={[
          {
            label: scope === "platform" ? "Schools" : "Learners",
            value: scope === "platform" ? d.totalSchools : d.learnerCount,
          },
          { label: "Teachers", value: d.teacherCount },
          { label: "Alerts", value: d.criticalAlerts },
        ]}
      />
      <DashboardKpiGrid>
        <DashboardKpiCard
          label={scope === "platform" ? "Schools" : "Learners"}
          value={scope === "platform" ? d.totalSchools : d.learnerCount}
          icon={scope === "platform" ? Building2 : GraduationCap}
        />
        <DashboardKpiCard
          label="Teachers"
          value={d.teacherCount}
          icon={UsersRound}
        />
        <DashboardKpiCard
          label={scope === "platform" ? "Failed provisioning" : "Pending users"}
          value={scope === "platform" ? null : d.pendingUserActions}
          icon={CheckSquare2}
        />
        <DashboardKpiCard
          label={
            scope === "platform" ? "Upcoming expiries" : "Profile completeness"
          }
          value={
            scope === "platform"
              ? null
              : d.profileCompleteness === null
                ? null
                : `${d.profileCompleteness}%`
          }
          icon={HeartPulse}
        />
      </DashboardKpiGrid>
      <DashboardQuickActions actions={actions} />
      {scope === "platform" && numericData(d.schoolsByLifecycle).length ? (
        <div id="distribution">
          <DashboardBarChart data={numericData(d.schoolsByLifecycle)} />
        </div>
      ) : null}
      <div className="grid gap-6 xl:grid-cols-2">
        <DashboardSection
          id="tasks"
          title="Tasks"
          description={
            tasks.isError
              ? "This widget is temporarily unavailable."
              : undefined
          }
        >
          <DashboardTaskList items={tasks.data ?? []} />
        </DashboardSection>
        <DashboardSection
          id="alerts"
          title="Alerts"
          description={
            alerts.isError
              ? "This widget is temporarily unavailable."
              : undefined
          }
        >
          <DashboardAlertList items={alerts.data ?? d.systemAlerts} />
        </DashboardSection>
      </div>
      {scope === "school" ? <SchoolReadinessSummary /> : null}
      {scope === "school" && !hidden.includes("module_readiness") ? (
        <DashboardSection
          id="module-readiness"
          title="Module readiness"
          description="Only readiness returned by the backend is shown."
        >
          <SimpleItems
            items={d.moduleReadiness}
            empty="No module readiness records were returned."
          />
        </DashboardSection>
      ) : null}
      {showHealth && scope === "school" ? (
        <DashboardSection title="Subscription and access state">
          <RecordSummary record={d.subscription ?? {}} />
        </DashboardSection>
      ) : null}
      {scope === "school" ? (
        <DashboardSection id="activity" title="Recent activity">
          <SimpleItems
            items={d.recentActivity}
            empty="No recent audit summaries were returned."
          />
        </DashboardSection>
      ) : null}
    </DashboardPage>
  );
}

export function LeadershipDashboardView(){const view=useLeadershipView();const query=useLeadershipDashboard(view);if(query.isPending)return <DashboardPage><DashboardHeaderSkeleton/></DashboardPage>;if(query.isError||!query.data)return <DashboardPage><DashboardUnavailableState onRetry={()=>query.refetch()}/></DashboardPage>;const d=query.data,w=d.widgets;const actions:QuickAction[]=[{title:"Review action queue",description:"Open current leadership actions.",href:"#actions",icon:ListTodo,permission:"view_leadership_action_queue"},{title:"Review attendance",description:"Inspect the authorized attendance summary.",href:"#attendance",icon:UsersRound,permission:"view_attendance_intelligence"},{title:"Review compliance",description:"Inspect teaching compliance summaries.",href:"#compliance",icon:ClipboardCheck,permission:"view_teacher_compliance"},{title:"Finance summary",description:"View only when explicitly authorized.",href:"#finance",icon:WalletCards,permission:"view_finance_oversight",excludeRoles:["HOD"]}];return <DashboardPage><DashboardHeader title={`${view[0].toUpperCase()}${view.slice(1)} dashboard`} description="Role-scoped school oversight from the leadership portal." role={view.toUpperCase()} lastRefreshedAt={d.lastRefreshedAt} refreshing={query.isFetching} onRefresh={()=>query.refetch()}/><DashboardWelcomeCard focus={view==="hod"?"Focus on department teaching quality, readiness and compliance.":"Review the highest-priority school signals and actions."}/><DashboardQuickActions actions={actions}/><GradesByEducationLevel/><DashboardSection title="Academic context"><RecordSummary record={d.academicContext}/></DashboardSection><div className="grid gap-6 xl:grid-cols-2">{Object.entries(w).map(([key,value])=><DashboardSection key={key} id={key.replaceAll("_","-")} title={key.replaceAll("_"," ")}><RecordSummary record={asRecord(value)}/>{Array.isArray(value)?<SimpleItems items={asRecords(value)} empty="No items were returned."/>:null}</DashboardSection>)}</div></DashboardPage>}

export function TeacherDashboardView(){const query=useTeacherDashboard();const tasks=useTeacherTasks();if(query.isPending)return <DashboardPage><DashboardHeaderSkeleton/></DashboardPage>;if(query.isError||!query.data)return <DashboardPage><DashboardUnavailableState onRetry={()=>query.refetch()}/></DashboardPage>;const d=query.data;const analyticsNumbers=Object.fromEntries(Object.entries(d.analytics).filter((e):e is[string,number]=>typeof e[1]==="number"));const actions:QuickAction[]=[{title:"My learners",description:"Open the roster for your assigned classes.",href:"/workspace/teacher/learners",icon:UsersRound,permission:"access_teacher_portal"},{title:"Today's timetable",description:"Review lessons returned for today.",href:"#timetable",icon:CalendarDays,permission:"access_teacher_portal"},{title:"Attendance tasks",description:"Review pending attendance work.",href:"#tasks",icon:UsersRound,permission:"manage_authorized_attendance"},{title:"Teaching assignments",description:"Review your authoritative allocations.",href:"#assignments",icon:BookOpen,permission:"access_teacher_portal"},{title:"Mark-entry tasks",description:"Review authorized assessment work.",href:"#tasks",icon:ClipboardCheck,permission:"enter_authorized_marks"}];return <DashboardPage><DashboardHeader title="Teaching workspace" description="Your next lessons, assignments and actionable work." role="Teacher" lastRefreshedAt={d.lastRefreshedAt} refreshing={query.isFetching} onRefresh={()=>query.refetch()}/><DashboardWelcomeCard focus="See what needs your attention next, within your assigned academic scope."/><DashboardKpiGrid><DashboardKpiCard label="Today's lessons" value={d.todaysTimetable.length} icon={CalendarDays}/><DashboardKpiCard label="Active assignments" value={d.assignments.length} icon={BookOpen}/><DashboardKpiCard label="Open tasks" value={tasks.data?.length??null} icon={ListTodo}/><DashboardKpiCard label="Announcements" value={d.announcements.length} icon={BellRing}/></DashboardKpiGrid><DashboardQuickActions actions={actions}/><TeachingCoverage ownClass/><div className="grid gap-6 xl:grid-cols-2"><DashboardSection id="timetable" title="Today's timetable"><SimpleItems items={d.todaysTimetable} empty="No lessons were returned for today."/></DashboardSection><DashboardSection id="tasks" title="What needs attention"><DashboardTaskList items={tasks.data??[]}/></DashboardSection><DashboardSection id="assignments" title="Teaching assignments"><TeachingAssignmentList active={d.assignments} upcoming={d.upcomingAssignments} weeklyLoad={d.weeklyTeachingLoad}/><Link className="mt-3 inline-block text-sm font-medium text-primary hover:underline" href="/workspace/teacher/assignments">All teaching assignments</Link></DashboardSection><DashboardSection title="Announcements"><SimpleItems items={d.announcements} empty="No announcements were returned."/></DashboardSection></div>{Object.keys(analyticsNumbers).length?<DashboardBarChart data={numericData(analyticsNumbers)}/>:null}</DashboardPage>}

export function ParentDashboardView(){const [learnerId,setLearnerId]=useState<string>();const query=useParentDashboard(learnerId);if(query.isPending)return <DashboardPage><DashboardHeaderSkeleton/></DashboardPage>;if(query.isError||!query.data)return <DashboardPage><DashboardUnavailableState onRetry={()=>query.refetch()}/></DashboardPage>;const d=query.data;const actions:QuickAction[]=[{title:"Linked children",description:"Choose a linked learner below.",href:"#children",icon:UsersRound,permission:"view_linked_learners"},{title:"Fee summary",description:"Review the selected learner's permitted fee summary.",href:"#finance",icon:WalletCards,permission:"view_linked_learner_finance"},{title:"Tasks",description:"Review appointments, consents and other tasks.",href:"#tasks",icon:ListTodo,permission:"view_own_parent_tasks"},{title:"Announcements",description:"Read current school communications.",href:"#announcements",icon:BellRing,permission:"access_parent_portal_phase_two"}];return <DashboardPage><DashboardHeader title="Family workspace" description="A secure overview for your linked learners." role="Parent / guardian" lastRefreshedAt={d.lastRefreshedAt} refreshing={query.isFetching} onRefresh={()=>query.refetch()}/><DashboardWelcomeCard focus="Select a linked learner and review only the information the school has released to you."/><DashboardKpiGrid><DashboardKpiCard label="Linked children" value={d.children.length} icon={UsersRound}/><DashboardKpiCard label="Outstanding homework" value={d.outstandingHomework} icon={BookOpen}/><DashboardKpiCard label="Unread notifications" value={d.unreadNotifications} icon={BellRing}/><DashboardKpiCard label="Fee balance" value={d.feeBalance} detail="Shown only when permitted by school policy." icon={WalletCards}/></DashboardKpiGrid><DashboardQuickActions actions={actions}/><DashboardSection id="children" title="Linked children" description="Changing learner reloads the server-scoped dashboard."><div className="flex flex-wrap gap-2">{d.children.map((child,index)=><button className="rounded-full border px-3 py-2 text-sm hover:bg-muted" key={String(child.id??index)} onClick={()=>typeof child.id==="string"&&setLearnerId(child.id)}>{String([child.full_name,child.name,[child.first_name,child.last_name].filter((value)=>typeof value==="string"&&value.trim()).join(" ")].find((value)=>typeof value==="string"&&value.trim())??`Learner ${index+1}`)}</button>)}</div></DashboardSection><div className="grid gap-6 xl:grid-cols-2"><DashboardSection id="tasks" title="Tasks"><DashboardTaskList items={d.tasks}/></DashboardSection><DashboardSection id="announcements" title="Announcements"><SimpleItems items={d.announcements} empty="No announcements were returned."/></DashboardSection><DashboardSection title="Attendance summary"><RecordSummary record={d.attendance}/></DashboardSection><DashboardSection id="finance" title="Selected learner"><RecordSummary record={d.selectedChild}/></DashboardSection><PortalReceipts portal="parent" learnerId={learnerId ?? nullableString(d.selectedChild.id) ?? nullableString(d.children[0]?.id) ?? undefined}/></div></DashboardPage>}

export function LearnerDashboardView(){const query=useLearnerDashboard();if(query.isPending)return <DashboardPage><DashboardHeaderSkeleton/></DashboardPage>;if(query.isError||!query.data)return <DashboardPage><DashboardUnavailableState onRetry={()=>query.refetch()}/></DashboardPage>;const d=query.data;const average=nullableNumber(d.latestResult.average_percentage);const actions:QuickAction[]=[{title:"Homework due",description:"Review homework returned by the server.",href:"#homework",icon:BookOpen,permission:"access_learner_portal_phase_two"},{title:"Today's timetable",description:"Review today's published timetable.",href:"#timetable",icon:CalendarDays,permission:"access_learner_portal_phase_two"},{title:"Learning resources",description:"Review available resource count.",href:"#resources",icon:GraduationCap,permission:"view_published_learning_resources"},{title:"Task inbox",description:"Review your current tasks.",href:"#tasks",icon:ListTodo,permission:"access_learner_portal_phase_two"}];return <DashboardPage><DashboardHeader title="Learning workspace" description="Today's timetable, homework and released school information." role="Learner" lastRefreshedAt={d.lastRefreshedAt} refreshing={query.isFetching} onRefresh={()=>query.refetch()}/><DashboardWelcomeCard focus="Stay on top of today's learning and the work due next."/><DashboardKpiGrid><DashboardKpiCard label="Lessons today" value={d.timetable.length} icon={CalendarDays}/><DashboardKpiCard label="Homework due" value={d.homeworkDue.length} icon={BookOpen}/><DashboardKpiCard label="Unread notifications" value={d.unreadNotifications} icon={BellRing}/><DashboardKpiCard label="Latest released average" value={average===null?null:`${average}%`} icon={GraduationCap}/></DashboardKpiGrid><DashboardQuickActions actions={actions}/><div className="grid gap-6 xl:grid-cols-2"><DashboardSection id="timetable" title="Today's timetable"><SimpleItems items={d.timetable} empty="No published lessons were returned for today."/></DashboardSection><DashboardSection id="tasks" title="Task inbox"><DashboardTaskList items={d.tasks}/></DashboardSection><DashboardSection id="homework" title="Homework due"><SimpleItems items={[...d.overdueHomework,...d.homeworkDue]} empty="No homework due was returned."/></DashboardSection><DashboardSection title="Attendance summary"><RecordSummary record={d.attendance}/></DashboardSection></div><PortalReceipts portal="learner"/><DashboardSection id="resources" title="Offline learning resources"><p className="text-sm text-muted-foreground">Available offline resources: <strong className="text-foreground">{d.offlineResources??"Unavailable"}</strong></p></DashboardSection></DashboardPage>}
