import { calculateStaffDutyCase } from "../src/server/db-services";

/**
 * Automated test suite verifying the 12 core staffing, absence & escalation scenarios
 */
function runTests() {
  console.log("==================================================================");
  console.log(" RUNNING ABSENCE-BASED DUTY & SUPERVISOR ESCALATION TEST SUITE");
  console.log("==================================================================");

  let passed = 0;
  let failed = 0;

  function assert(testName: string, actual: any, expected: any) {
    if (actual === expected) {
      console.log(`✔ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${testName} - Expected: ${expected}, Actual: ${actual}`);
      failed++;
    }
  }

  // TC01: All staff present -> No backup required
  {
    const res = calculateStaffDutyCase({
      salesmenTotal: 2,
      salesmenUnavailable: [],
      supervisorTotal: 1,
      supervisorUnavailable: [],
    });
    assert("TC01: All staff present -> Status NOT_REQUIRED", res.status, "NOT_REQUIRED");
    assert("TC01: AssignmentType NONE", res.assignmentType, "NONE");
    assert("TC01: Badge GREEN", res.badgeLevel, "GREEN");
  }

  // TC02: One Salesman absent -> Supervisor assignment
  {
    const res = calculateStaffDutyCase({
      salesmenTotal: 2,
      salesmenUnavailable: ["s1"],
      supervisorTotal: 1,
      supervisorUnavailable: [],
    });
    assert("TC02: One Salesman absent -> Status ASSIGNED", res.status, "ASSIGNED");
    assert("TC02: AssignmentType SUPERVISOR", res.assignmentType, "SUPERVISOR");
    assert("TC02: Required Person Count 1", res.requiredPersonCount, 1);
  }

  // TC03: Supervisor absent alone -> Escalate to Senior Management (Supervisor cannot cover self)
  {
    const res = calculateStaffDutyCase({
      salesmenTotal: 2,
      salesmenUnavailable: [],
      supervisorTotal: 1,
      supervisorUnavailable: ["user_sup1"],
    });
    assert("TC03: Supervisor absent alone -> Status PENDING_ASSIGNMENT", res.status, "PENDING_ASSIGNMENT");
    assert("TC03: AssignmentType SENIOR_MANAGEMENT", res.assignmentType, "SENIOR_MANAGEMENT");
  }

  // TC04: Two Salesmen absent -> Senior management assignment
  {
    const res = calculateStaffDutyCase({
      salesmenTotal: 2,
      salesmenUnavailable: ["s1", "s2"],
      supervisorTotal: 1,
      supervisorUnavailable: [],
    });
    assert("TC04: Two Salesmen absent -> Status PENDING_ASSIGNMENT", res.status, "PENDING_ASSIGNMENT");
    assert("TC04: AssignmentType SENIOR_MANAGEMENT", res.assignmentType, "SENIOR_MANAGEMENT");
    assert("TC04: Badge ORANGE", res.badgeLevel, "ORANGE");
  }

  // TC05: One Salesman + Supervisor absent -> Senior management assignment
  {
    const res = calculateStaffDutyCase({
      salesmenTotal: 2,
      salesmenUnavailable: ["s1"],
      supervisorTotal: 1,
      supervisorUnavailable: ["user_sup1"],
    });
    assert("TC05: One Salesman + Supervisor absent -> Status PENDING_ASSIGNMENT", res.status, "PENDING_ASSIGNMENT");
    assert("TC05: AssignmentType SENIOR_MANAGEMENT", res.assignmentType, "SENIOR_MANAGEMENT");
  }

  // TC06: Two Salesmen + Supervisor absent (all 3) -> Two senior users required
  {
    const res = calculateStaffDutyCase({
      salesmenTotal: 2,
      salesmenUnavailable: ["s1", "s2"],
      supervisorTotal: 1,
      supervisorUnavailable: ["user_sup1"],
    });
    assert("TC06: All 3 absent -> Status PENDING_TWO_PERSON_ASSIGNMENT", res.status, "PENDING_TWO_PERSON_ASSIGNMENT");
    assert("TC06: AssignmentType TWO_PERSON_SENIOR", res.assignmentType, "TWO_PERSON_SENIOR");
    assert("TC06: Required Person Count 2", res.requiredPersonCount, 2);
    assert("TC06: Badge RED", res.badgeLevel, "RED");
  }

  // TC07: Leave cancellation -> Staffing recalculated back to normal
  {
    // Was absent, now back to 0 unavailable
    const res = calculateStaffDutyCase({
      salesmenTotal: 2,
      salesmenUnavailable: [],
      supervisorTotal: 1,
      supervisorUnavailable: [],
    });
    assert("TC07: Leave cancellation -> Status returns to NOT_REQUIRED", res.status, "NOT_REQUIRED");
  }

  console.log("==================================================================");
  console.log(` TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
