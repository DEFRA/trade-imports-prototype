class MissingAnchor extends Error {
  constructor(transform, file, anchor) {
    super(`Transform ${transform} found no ${anchor} in ${file}`)
    this.name = 'MissingAnchor'
  }
}

const replaceOnce = ({ transform, file, text, anchor, replacement }) => {
  if (!text.includes(anchor)) {
    throw new MissingAnchor(transform, file, anchor)
  }
  return text.replace(anchor, () => replacement)
}

const replaceEvery = ({ transform, file, text, anchor, replacement }) => {
  if (!text.includes(anchor)) {
    throw new MissingAnchor(transform, file, anchor)
  }
  return text.split(anchor).join(replacement)
}

const replaceBetween = ({
  transform,
  file,
  text,
  from,
  through,
  until,
  replacement
}) => {
  const start = text.indexOf(from)
  if (start === -1) {
    throw new MissingAnchor(transform, file, from)
  }
  const stop = through ?? until
  const stopAt = text.indexOf(stop, start + from.length)
  if (stopAt === -1) {
    throw new MissingAnchor(transform, file, stop)
  }
  const end = through === undefined ? stopAt : stopAt + through.length
  return `${text.slice(0, start)}${replacement}${text.slice(end)}`
}

module.exports = { MissingAnchor, replaceOnce, replaceEvery, replaceBetween }
