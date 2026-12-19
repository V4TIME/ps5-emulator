import { useRef, useState } from 'react'
import { jpegSize } from './console.js'
import './profile.css'

async function thumbnail(file) {
  if (!['image/jpeg', 'image/png'].includes(file.type) || !file.size || file.size > 8 * 1024 * 1024)
    throw new Error('Unsupported file')
  const bytes = new DataView(await file.arrayBuffer())
  if (bytes.byteLength !== file.size) throw new Error('Incomplete file')
  let size
  if (file.type === 'image/jpeg') size = jpegSize(bytes)
  else if (bytes.getUint32(0) === 0x89504e47 && bytes.getUint32(4) === 0x0d0a1a0a && bytes.getUint32(12) === 0x49484452)
    size = [bytes.getUint32(16), bytes.getUint32(20)]
  const [width, height] = size || []
  if (!width || !height || width * height > 24000000 || Math.max(width, height) > 8192)
    throw new Error('Unsupported dimensions')

  // Decode the same bytes we checked, not a second read of the provider URI.
  const image = await createImageBitmap(new Blob([bytes], { type: file.type }))
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  try {
    const edge = Math.min(image.width, image.height)
    const context = canvas.getContext('2d')
    context.fillStyle = '#141426'
    context.fillRect(0, 0, 192, 192)
    context.drawImage(image, (image.width - edge) / 2, (image.height - edge) / 2, edge, edge, 0, 0, 192, 192)
  } finally { image.close() }
  for (const quality of [.88, .75, .6, .45]) {
    const url = canvas.toDataURL('image/jpeg', quality)
    if (url.startsWith('data:image/jpeg;base64,') && url.length <= 32768) return url
  }
  throw new Error('Thumbnail too large')
}

export function ProfilePhoto({ players, profile, children }) {
  const index = players.active
  const [photo, setPhoto] = useState(players.photos[index])
  const [bio, setBio] = useState(players.bios[index])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef(null)
  const request = useRef(0)
  const changed = photo !== players.photos[index] || bio !== players.bios[index]
  function reset(value) {
    request.current++
    setPhoto(value)
    setBusy(false)
    setError('')
  }
  async function choose(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    const id = ++request.current
    setBusy(true)
    setError('')
    try {
      const result = await thumbnail(file)
      if (input.current && id === request.current) setPhoto(result)
    } catch {
      if (input.current && id === request.current) setError('Choose a readable JPEG or PNG up to 8 MB, 24 MP and 8192 pixels per side.')
    } finally {
      if (input.current && id === request.current) setBusy(false)
    }
  }
  function save() {
    if (profile('identity', { index, photo, bio })) setError('')
    else setError('Couldn’t save this profile. Check the bio and try again.')
  }
  return <section className="profile-editor" aria-label="Photo and bio">
    <div className="row">
      {photo ? <img className="hub-face" src={photo} alt="Photo preview"/> : children}
      <input ref={input} hidden type="file" accept="image/jpeg,image/png" aria-label="Profile photo" onChange={choose}/>
      <button disabled={busy} onClick={() => input.current.click()}>{photo ? 'Replace photo' : 'Choose photo'}</button>
      {photo && <button onClick={() => reset('')}>Remove photo</button>}
    </div>
    <p aria-live="polite">{busy ? 'Preparing preview…' : changed ? 'Preview · Save profile to keep changes' : 'JPEG or PNG · Center crop · This device only'}</p>
    {error && <p role="alert">{error}</p>}
    <div className="row"><label htmlFor="profile-bio">Bio</label><span>{[...bio].length} / 160</span></div>
    <input id="profile-bio" autoComplete="off" placeholder="About me" value={bio}
      onChange={e => setBio([...e.target.value].slice(0, 160).join(''))}/>
    <div className="row">
      <button className="primary" disabled={!changed || busy} onClick={save}>Save profile</button>
      <button disabled={!changed && !busy && !error} onClick={() => { reset(players.photos[index]); setBio(players.bios[index]) }}>Cancel changes</button>
    </div>
  </section>
}
