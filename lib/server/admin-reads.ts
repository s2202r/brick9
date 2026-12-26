import 'server-only'
import { platformAdmin } from './access'

/** The layout shows the denied screen; this stops a page from reading anything on its own. */
export async function adminDb() {
  const admin = await platformAdmin()
  if (!admin) throw new Error('Platform admin only')
  return admin.db
}

/** Places a unit or rule can belong to, with the state added so equal names can be told apart. */
export async function placesAbove(levels: ('country' | 'state' | 'district')[]) {
  const { data, error } = await (await adminDb()).from('locations').select('id, level, name_en, parent:parent_id(name_en)').in('level', levels).eq('approval', 'approved').order('level').order('name_en')
  if (error) throw new Error(error.message)
  return data.map((l) => ({ id: l.id, label: l.level === 'district' ? `${l.name_en}, ${l.parent?.name_en}` : l.name_en, level: l.level }))
}
