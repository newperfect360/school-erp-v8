// GR number to PRINT: the register admission number. Imported students
// initially had grNo = PEN (UDISE), so PEN must never print as GR.
export function displayGrNo(student = {}) {
  const admission = String(student.admissionNo ?? '').trim();
  const gr = String(student.grNo ?? '').trim();
  const pen = String(student.pen ?? '').trim();
  // PEN is an 11-digit UDISE number; a long numeric value is never a
  // register GR/admission number, even when the pen field is blank.
  const isPenLike = v => /^\d{9,}$/.test(v);
  if (admission && admission !== pen && !isPenLike(admission)) return admission;
  if (gr && gr !== pen && !isPenLike(gr)) return gr;
  return '-';
}
