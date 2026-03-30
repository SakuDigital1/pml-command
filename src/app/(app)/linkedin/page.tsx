"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { getLinkedInPosts, createLinkedInPost, getLinkedInComments, createLinkedInComment, updateLinkedInComment } from "@/lib/services/linkedin"
import { createLead } from "@/lib/services/leads"
import { createTask } from "@/lib/services/tasks"
import { addConversationEntry } from "@/lib/services/conversations"
import { getStageByName } from "@/lib/services/pipeline"
import { Topbar } from "@/components/layout/Topbar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Globe, MessageSquare, Plus, Flame, Eye, Heart, Share2, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { format } from "date-fns"
import type { LinkedInPost, LinkedInComment, LinkedInCommentStatus } from "@/lib/types/database"

export default function LinkedInPage() {
  const [posts, setPosts] = useState<LinkedInPost[]>([])
  const [comments, setComments] = useState<(LinkedInComment & { linkedin_post: Partial<LinkedInPost> | null })[]>([])
  const [loading, setLoading] = useState(true)
  const [showNewPost, setShowNewPost] = useState(false)
  const [showNewComment, setShowNewComment] = useState(false)
  const [commentFilter, setCommentFilter] = useState<string>("unread")

  // New post form
  const [postDate, setPostDate] = useState(new Date().toISOString().split("T")[0])
  const [postSummary, setPostSummary] = useState("")
  const [postUrl, setPostUrl] = useState("")
  const [postTopic, setPostTopic] = useState("")
  const [postHook, setPostHook] = useState("")

  // New comment form
  const [commentPostId, setCommentPostId] = useState("")
  const [commenterName, setCommenterName] = useState("")
  const [commentText, setCommentText] = useState("")
  const [commenterTitle, setCommenterTitle] = useState("")
  const [commenterCompany, setCommenterCompany] = useState("")
  const [commenterUrl, setCommenterUrl] = useState("")
  const [isHighIntent, setIsHighIntent] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const supabase = createClient()
      const [postData, commentData] = await Promise.all([
        getLinkedInPosts(supabase),
        getLinkedInComments(supabase, {
          status: commentFilter !== "all" ? (commentFilter as LinkedInCommentStatus) : undefined,
          limit: 100,
        }),
      ])
      setPosts(postData || [])
      setComments((commentData || []) as (LinkedInComment & { linkedin_post: Partial<LinkedInPost> | null })[])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [commentFilter])

  useEffect(() => { loadData() }, [loadData])

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await createLinkedInPost(supabase, user.id, {
        post_date: postDate,
        content_summary: postSummary,
        post_url: postUrl || undefined,
        topic: postTopic || undefined,
        hook: postHook || undefined,
      })
      toast.success("Post logged")
      setPostSummary("")
      setPostUrl("")
      setPostTopic("")
      setPostHook("")
      setShowNewPost(false)
      loadData()
    } catch {
      toast.error("Failed to log post")
    }
  }

  const handleCreateComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!commentPostId) { toast.error("Select a post"); return }
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await createLinkedInComment(supabase, user.id, {
        linkedin_post_id: commentPostId,
        commenter_name: commenterName,
        comment_text: commentText,
        commenter_title: commenterTitle || undefined,
        commenter_company: commenterCompany || undefined,
        commenter_linkedin_url: commenterUrl || undefined,
        is_high_intent: isHighIntent,
        intent_score: isHighIntent ? 30 : 5,
      })
      toast.success("Comment logged")
      setCommenterName("")
      setCommentText("")
      setCommenterTitle("")
      setCommenterCompany("")
      setCommenterUrl("")
      setIsHighIntent(false)
      setShowNewComment(false)
      loadData()
    } catch {
      toast.error("Failed to log comment")
    }
  }

  const handleCommentAction = async (commentId: string, status: LinkedInCommentStatus, replyText?: string) => {
    try {
      const supabase = createClient()
      const updates: Record<string, unknown> = { status }
      if (replyText) {
        updates.reply_text = replyText
        updates.replied_at = new Date().toISOString()
      }
      await updateLinkedInComment(supabase, commentId, updates)
      toast.success(`Marked as ${status.replace(/_/g, " ")}`)
      loadData()
    } catch {
      toast.error("Failed to update")
    }
  }

  const handleFlagAsLead = async (comment: LinkedInComment & { linkedin_post: Partial<LinkedInPost> | null }) => {
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const stage = await getStageByName(supabase, "New Lead")
      if (!stage) return

      const lead = await createLead(supabase, user.id, {
        name: comment.commenter_name,
        source: "linkedin_comment",
        source_detail: comment.linkedin_post?.content_summary?.slice(0, 100),
        pipeline_stage_id: stage.id,
        company_name: comment.commenter_company || undefined,
        title: comment.commenter_title || undefined,
        linkedin_url: comment.commenter_linkedin_url || undefined,
      })

      if (lead) {
        await updateLinkedInComment(supabase, comment.id, { status: "flagged_as_lead", lead_id: lead.id })

        await createTask(supabase, user.id, {
          title: `DM ${comment.commenter_name} — re: ${comment.linkedin_post?.topic || "LinkedIn comment"}`,
          lead_id: lead.id,
          task_type: "linkedin_dm",
          priority: "high",
          due_date: new Date().toISOString().split("T")[0],
        })

        await addConversationEntry(
          supabase, user.id, lead.id, "linkedin_comment",
          `Comment: "${comment.comment_text}"`
        )

        toast.success(`Lead created for ${comment.commenter_name}`)
      }
      loadData()
    } catch {
      toast.error("Failed to create lead")
    }
  }

  return (
    <>
      <Topbar title="LinkedIn" />

      <div className="p-6 max-w-6xl space-y-6">
        <Tabs defaultValue="comments">
          <TabsList>
            <TabsTrigger value="comments">
              <MessageSquare className="h-3.5 w-3.5 mr-1" /> Comment Queue
            </TabsTrigger>
            <TabsTrigger value="posts">
              <Globe className="h-3.5 w-3.5 mr-1" /> Posts
            </TabsTrigger>
          </TabsList>

          {/* COMMENT QUEUE TAB */}
          <TabsContent value="comments" className="space-y-4 mt-4">
            <div className="flex items-center gap-3">
              <Select value={commentFilter} onValueChange={(v) => v && setCommentFilter(v)}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unread">Unread</SelectItem>
                  <SelectItem value="flagged_as_lead">Flagged as Lead</SelectItem>
                  <SelectItem value="replied">Replied</SelectItem>
                  <SelectItem value="all">All</SelectItem>
                </SelectContent>
              </Select>

              <Button size="sm" onClick={() => setShowNewComment(!showNewComment)}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Log Comment
              </Button>

              <span className="text-xs text-muted-foreground ml-auto">{comments.length} comments</span>
            </div>

            {showNewComment && (
              <Card>
                <CardContent className="pt-4">
                  <form onSubmit={handleCreateComment} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs">Post *</Label>
                        <Select value={commentPostId} onValueChange={(v) => v && setCommentPostId(v)}>
                          <SelectTrigger><SelectValue placeholder="Select post" /></SelectTrigger>
                          <SelectContent>
                            {posts.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {format(new Date(p.post_date), "MMM d")} — {p.content_summary.slice(0, 50)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs">Commenter Name *</Label>
                        <Input value={commenterName} onChange={(e) => setCommenterName(e.target.value)} required />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Comment Text *</Label>
                      <Textarea value={commentText} onChange={(e) => setCommentText(e.target.value)} rows={2} required />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div><Label className="text-xs">Title</Label><Input value={commenterTitle} onChange={(e) => setCommenterTitle(e.target.value)} placeholder="e.g. VP Marketing" /></div>
                      <div><Label className="text-xs">Company</Label><Input value={commenterCompany} onChange={(e) => setCommenterCompany(e.target.value)} /></div>
                      <div><Label className="text-xs">LinkedIn URL</Label><Input value={commenterUrl} onChange={(e) => setCommenterUrl(e.target.value)} /></div>
                    </div>
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={isHighIntent} onChange={(e) => setIsHighIntent(e.target.checked)} className="rounded" />
                        <Flame className="h-3.5 w-3.5 text-orange-500" /> High Intent
                      </label>
                      <Button type="submit" size="sm">Log Comment</Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {loading ? (
              <p className="text-muted-foreground text-center py-8 animate-pulse">Loading...</p>
            ) : comments.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No comments in this view.</p>
            ) : (
              <div className="space-y-2">
                {comments.map((comment) => (
                  <Card key={comment.id} className={comment.is_high_intent ? "border-orange-500/20" : ""}>
                    <CardContent className="py-3 px-4">
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            {comment.is_high_intent && <Flame className="h-3.5 w-3.5 text-orange-500" />}
                            <span className="text-sm font-medium">{comment.commenter_name}</span>
                            {comment.commenter_title && (
                              <span className="text-xs text-muted-foreground">{comment.commenter_title}</span>
                            )}
                            {comment.commenter_company && (
                              <span className="text-xs text-muted-foreground">@ {comment.commenter_company}</span>
                            )}
                            <Badge variant="outline" className="text-[10px] ml-auto">{comment.status.replace(/_/g, " ")}</Badge>
                          </div>
                          <p className="text-sm mb-1">&ldquo;{comment.comment_text}&rdquo;</p>
                          <p className="text-[10px] text-muted-foreground">
                            On: {comment.linkedin_post?.content_summary?.slice(0, 60)}... — {comment.linkedin_post?.post_date && format(new Date(comment.linkedin_post.post_date), "MMM d")}
                          </p>
                          {comment.reply_text && (
                            <p className="text-xs text-muted-foreground mt-1 italic">Reply: {comment.reply_text}</p>
                          )}
                        </div>

                        <div className="flex gap-1 shrink-0">
                          {comment.status === "unread" && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => handleCommentAction(comment.id, "replied")}>
                                Replied
                              </Button>
                              <Button size="sm" variant="default" onClick={() => handleFlagAsLead(comment)}>
                                <UserPlus className="h-3.5 w-3.5 mr-1" /> Lead
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => handleCommentAction(comment.id, "ignored")}>
                                Ignore
                              </Button>
                            </>
                          )}
                          {comment.status === "flagged_as_lead" && comment.lead_id && (
                            <Button size="sm" variant="ghost" render={<a href={`/leads/${comment.lead_id}`} />}>
                              View Lead
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* POSTS TAB */}
          <TabsContent value="posts" className="space-y-4 mt-4">
            <div className="flex items-center gap-3">
              <Button size="sm" onClick={() => setShowNewPost(!showNewPost)}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Log Post
              </Button>
              <span className="text-xs text-muted-foreground ml-auto">{posts.length} posts</span>
            </div>

            {showNewPost && (
              <Card>
                <CardContent className="pt-4">
                  <form onSubmit={handleCreatePost} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label className="text-xs">Date *</Label><Input type="date" value={postDate} onChange={(e) => setPostDate(e.target.value)} required /></div>
                      <div><Label className="text-xs">Topic</Label><Input value={postTopic} onChange={(e) => setPostTopic(e.target.value)} placeholder="e.g. CAPI, Attribution" /></div>
                    </div>
                    <div><Label className="text-xs">Hook / Headline</Label><Input value={postHook} onChange={(e) => setPostHook(e.target.value)} placeholder="The first line..." /></div>
                    <div><Label className="text-xs">Content Summary *</Label><Textarea value={postSummary} onChange={(e) => setPostSummary(e.target.value)} rows={3} required /></div>
                    <div><Label className="text-xs">Post URL</Label><Input value={postUrl} onChange={(e) => setPostUrl(e.target.value)} placeholder="https://linkedin.com/..." /></div>
                    <Button type="submit" size="sm">Log Post</Button>
                  </form>
                </CardContent>
              </Card>
            )}

            <div className="space-y-2">
              {posts.map((post) => (
                <Card key={post.id}>
                  <CardContent className="py-3 px-4">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs text-muted-foreground">{format(new Date(post.post_date), "MMM d, yyyy")}</span>
                      {post.topic && <Badge variant="secondary" className="text-[10px]">{post.topic}</Badge>}
                    </div>
                    {post.hook && <p className="text-sm font-medium mb-1">{post.hook}</p>}
                    <p className="text-sm text-muted-foreground">{post.content_summary}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Eye className="h-3 w-3" /> {post.impressions}</span>
                      <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> {post.likes}</span>
                      <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" /> {post.comments_count}</span>
                      <span className="flex items-center gap-1"><Share2 className="h-3 w-3" /> {post.shares}</span>
                      {post.leads_generated > 0 && (
                        <span className="flex items-center gap-1 text-green-500"><UserPlus className="h-3 w-3" /> {post.leads_generated} leads</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}
