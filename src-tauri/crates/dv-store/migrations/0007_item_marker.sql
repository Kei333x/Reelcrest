-- The fragment that numbers the videos of one page took the new name of the app.
UPDATE downloads SET url = replace(url, '#downvid-item=', '#reelcrest-item=')
WHERE instr(url, '#downvid-item=') > 0;
