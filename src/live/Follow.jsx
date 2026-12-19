const profile = 'https://www.instagram.com/anandhan.apk?cnvx=Nm1vM3Zwc3JwMm0z'

export function Follow({ inline = false, inactive = false }) {
  return <a className={inline ? 'follow' : 'follow floating-follow'} href={profile}
    aria-label="Follow me on Instagram" inert={inactive ? '' : undefined}
    target={navigator.userAgent.includes('GTA6EmulatorApp') ? '_self' : '_blank'} rel="noopener noreferrer">
    <img src={`${import.meta.env.BASE_URL}instagram-logo.png`} alt=""/>
    <span>FOLLOW ME</span>
  </a>
}
