// Load tab-specific code on demand; preload it later for complete offline use.
export const loadDriverWorkspace=()=>import('@/app/fahrlehrer/mobile-workspace');
export const loadDriverDetails=()=>import('@/app/fahrlehrer/student-details');
export const loadDriverHelp=()=>import('@/app/fahrlehrer/help-center');
export const loadDriverBkf=()=>import('@/app/fahrlehrer/bkf-calculator');
export const loadDriverReceipts=()=>import('@/app/mitarbeiter-belege/receipt-mobile');
export const loadDriverLessonPlan=()=>import('@/components/student-lesson-plan');
export const loadDriverShared=()=>import('@/components/diagram-shared-list');
export const loadDriverDiagram=()=>import('@/components/training-diagram');
let prepared:Promise<unknown>|null=null;
export function preloadDriverFeatures(){return prepared||=(Promise.all([loadDriverWorkspace(),loadDriverDetails(),loadDriverHelp(),loadDriverBkf(),loadDriverReceipts(),loadDriverLessonPlan(),loadDriverShared(),loadDriverDiagram()]).catch(e=>{prepared=null;throw e;}));}
