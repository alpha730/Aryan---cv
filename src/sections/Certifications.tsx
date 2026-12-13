import { certifications } from "../data/profile"

export default function Certifications() {
  const credential = certifications[0]
  return <>
    <h3>{credential.title}</h3>
    <p>{credential.issuer}</p>
  </>
}
