/** The PerfectEdu mark: the Marathi letter प under a school roof. A school's own logo is separate (SchoolMark). */
export default function BrandMark({size=44,boxed=true}){
 return <svg className="pe-logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">{boxed&&<rect width="64" height="64" rx="14" fill="#102e50"/>}<path d="M32 9.500 50.500 22.500H13.500z" fill="#e6b450" stroke="#e6b450" strokeWidth="2.500" strokeLinejoin="round"/><path d="M13 30.500h38M21.500 31v5a9 9 0 0 0 9 9H42M42 31v22.500" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
