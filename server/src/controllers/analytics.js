import { Follow } from '../models/User.js'
import { Post } from '../models/Post.js'

function eventCounts(field, start) {
  return [
    { $unwind: field },
    { $match: { [`${field.slice(1)}.createdAt`]: { $gte: start } } },
    { $group: { _id: { $dateToString: { date: `${field}.createdAt`, format: '%Y-%m-%d', timezone: 'UTC' } }, count: { $sum: 1 } } },
  ]
}

export async function analytics(req, res) {
  const start = new Date()
  start.setUTCHours(0, 0, 0, 0)
  start.setUTCDate(start.getUTCDate() - 6)
  const [result, followers, following] = await Promise.all([
    Post.aggregate([
      { $match: { author: req.user._id } },
      { $facet: {
        totals: [
          { $group: { _id: null, posts: { $sum: 1 }, likes: { $sum: { $size: '$likes' } }, comments: { $sum: { $size: '$comments' } } } },
        ],
        posts: [
          { $match: { createdAt: { $gte: start } } },
          { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: 'UTC' } }, count: { $sum: 1 } } },
        ],
        likes: eventCounts('$likes', start),
        comments: eventCounts('$comments', start),
        popular: [
          { $project: { body: 1, image: 1, createdAt: 1, likes: { $size: '$likes' }, comments: { $size: '$comments' } } },
          { $addFields: { engagement: { $add: ['$likes', '$comments'] } } },
          { $sort: { engagement: -1, createdAt: -1, _id: -1 } },
          { $limit: 5 },
        ],
      } },
    ]),
    Follow.countDocuments({ target: req.user._id }),
    Follow.countDocuments({ user: req.user._id }),
  ])
  const [overview] = result
  const maps = Object.fromEntries(['posts', 'likes', 'comments'].map((key) => [
    key, new Map(overview[key].map(({ _id, count }) => [_id, count])),
  ]))
  const trend = Array.from({ length: 7 }, (_, day) => {
    const date = new Date(start)
    date.setUTCDate(date.getUTCDate() + day)
    const key = date.toISOString().slice(0, 10)
    return { date: key, posts: maps.posts.get(key) || 0, likes: maps.likes.get(key) || 0, comments: maps.comments.get(key) || 0 }
  })
  const { posts, likes, comments } = overview.totals[0] ?? { posts: 0, likes: 0, comments: 0 }
  res.json({ totals: { posts, likes, comments, followers, following }, trend, popular: overview.popular })
}
