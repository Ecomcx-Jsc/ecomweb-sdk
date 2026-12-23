import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { CommentForm } from "../src/client";

const login = { href: "/login?redirect=%2Fchao-mung", text: "Please sign in to comment.", link: "Sign in" };

test("comments for members only: a visitor sees the sign-in link, not a form", () => {
  const html = renderToStaticMarkup(<CommentForm postId={1} login={login} />);
  assert.doesNotMatch(html, /<form|<textarea/);
  assert.match(html, /<a href="\/login\?redirect=%2Fchao-mung">Sign in<\/a>/);
});

test("comments open to everyone: the form is there", () => {
  assert.match(renderToStaticMarkup(<CommentForm postId={1} />), /<textarea/);
});
