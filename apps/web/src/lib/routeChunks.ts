/**
 * Code for the pages that load only when someone opens them. main.tsx uses
 * these in `route.lazy` (so a navigation waits for the code, then
 * transitions, with no loading skeleton in between) and lib/prefetch.ts
 * starts them early when a link to them is hovered, focused or pressed.
 */
export const loadCompare = () => import('../pages/Compare');
// Update 3: the detail, plan and account pages too, to keep the first download under 600 kB.
export const loadStall = () => import('../pages/StallDetail');
export const loadDish = () => import('../pages/DishDetail');
export const loadMenuItem = () => import('../pages/MenuItemDetail');
export const loadPlan = () => import('../pages/Plan');
export const loadAccount = () => import('../pages/Account');
export const loadAdmin = () => import('../pages/admin/AdminApp');
export const loadOwner = () => import('../pages/owner/OwnerApp');
