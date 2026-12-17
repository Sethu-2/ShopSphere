import { Link } from "react-router-dom";
import PageState from "../components/ui/PageState";

function NotFound() {
    return (
        <PageState
            title="Page not found"
            message="The page you are looking for does not exist or has moved."
            className="py-24"
            action={
                <Link to="/" className="btn btn-primary">
                    Go to home
                </Link>
            }
        />
    );
}

export default NotFound;
