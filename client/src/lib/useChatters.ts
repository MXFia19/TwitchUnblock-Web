import { useEffect, useState } from 'react'
import { parseIRC as rawParseIRC } from '../../../public/assets/js/chat/irc.js'

const IRC_URL = 'wss://irc-ws.chat.twitch.tv:443'
/** Twitch updates its list this often */
const EVERY_MS = 120_000
const WAIT_MS = 5000
/** some of its servers send an empty list: another connection may get a full one */
const TRIES = 4
/** Twitch does not list chats of more than a thousand people */
const MAX_VIEWERS = 5000

const parseIRC = rawParseIRC as (line: string) => { command: string; params: string[] } | null

/** enters the chat without an account, counts who is there and leaves. 0: there was no list */
function countChatters(login: string) {
  return new Promise<number>((resolve) => {
    const me = `justinfan${Math.floor(10000 + Math.random() * 89999)}`
    const socket = new WebSocket(IRC_URL)
    let count = 0
    const finish = () => {
      clearTimeout(timer)
      socket.close()
      resolve(count)
    }
    const timer = setTimeout(finish, WAIT_MS)
    socket.onerror = finish
    socket.onopen = () => {
      socket.send('CAP REQ :twitch.tv/membership')
      socket.send(`NICK ${me}`)
      socket.send(`JOIN #${login}`)
    }
    socket.onmessage = ({ data }) => {
      for (const line of String(data).split('\r\n')) {
        const irc = line ? parseIRC(line) : null
        // the names come in several lines, and 366 closes them
        if (irc?.command === '353') count += irc.params.at(-1)!.split(' ').filter((name) => name && name !== me).length
        if (irc?.command === '366') return finish()
      }
    }
  })
}

/** how many accounts are connected to the chat. null when Twitch does not say.
    todo: not in use until it also works in big chats (components/LiveStats.tsx) */
export function useChatters(login: string, viewers: number) {
  const [count, setCount] = useState<number | null>(null)
  const isListed = viewers <= MAX_VIEWERS
  useEffect(() => {
    if (!isListed) return
    let isCurrent = true
    const read = async () => {
      if (document.hidden) return
      let found = 0
      for (let i = 0; i < TRIES && !found && isCurrent; i++) found = await countChatters(login)
      if (isCurrent) setCount(found || null)
    }
    void read()
    const timer = setInterval(read, EVERY_MS)
    return () => {
      isCurrent = false
      clearInterval(timer)
    }
  }, [login, isListed])
  return isListed ? count : null
}
