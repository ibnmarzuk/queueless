// Single entry point for data access. Uses Neon Postgres when DATABASE_URL is set, otherwise the in-memory demo store.
import * as demo from "./demo-store";
import * as pg from "./pg-store";

export type { SearchInput, BranchInput } from "./demo-store";

const live = () => !!process.env.DATABASE_URL;
type Impl = typeof pg;
const pick = <K extends keyof Impl>(k: K): Impl[K] =>
  (((...a: unknown[]) => Promise.resolve(((live() ? pg : demo) as any)[k](...a))) as unknown) as Impl[K]; // eslint-disable-line @typescript-eslint/no-explicit-any

export const searchBranches = pick("searchBranches");
export const getBranch = pick("getBranch");
export const getService = pick("getService");
export const joinQueue = pick("joinQueue");
export const ticketView = pick("ticketView");
export const callNext = pick("callNext");
export const ticketAction = pick("ticketAction");
export const staffBoard = pick("staffBoard");
export const listBranchesForStaff = pick("listBranchesForStaff");
export const registerOrganisation = pick("registerOrganisation");
export const myTickets = pick("myTickets");
export const checkIn = pick("checkIn");
export const submitFeedback = pick("submitFeedback");
export const listNotifications = pick("listNotifications");
export const unreadCount = pick("unreadCount");
export const markNotificationsRead = pick("markNotificationsRead");
export const listOrganisations = pick("listOrganisations");
export const getOrganisation = pick("getOrganisation");
export const listOrgBranches = pick("listOrgBranches");
export const getBranchAdmin = pick("getBranchAdmin");
export const addBranch = pick("addBranch");
export const updateBranch = pick("updateBranch");
export const addService = pick("addService");
export const setServiceActive = pick("setServiceActive");
export const setQueueLimit = pick("setQueueLimit");
export const getBilling = pick("getBilling");
export const setBilling = pick("setBilling");
export const findOrgByStripe = pick("findOrgByStripe");
export const recordBillingEvent = pick("recordBillingEvent");
export const forgetBillingEvent = pick("forgetBillingEvent");
export const getBillingCustomer = pick("getBillingCustomer");
export const getConnect = pick("getConnect");
export const getConnectAccount = pick("getConnectAccount");
export const setConnect = pick("setConnect");
export const findOrgByAccount = pick("findOrgByAccount");
export const setServiceFee = pick("setServiceFee");
export const ticketByPayRef = pick("ticketByPayRef");
export const serviceFeeInfo = pick("serviceFeeInfo");
export const submitSupport = pick("submitSupport");
export const listSupport = pick("listSupport");
export const setSupportResolved = pick("setSupportResolved");
export const setPriorityLane = pick("setPriorityLane");
export const setTicketPriority = pick("setTicketPriority");
export const addCounter = pick("addCounter");
export const analytics = pick("analytics");
export const setOrgStatus = pick("setOrgStatus");
export const setOrgPlan = pick("setOrgPlan");
export const platformStats = pick("platformStats");
export const recentAudit = pick("recentAudit");
export const storageMode = () => (live() ? "neon" : "demo");
